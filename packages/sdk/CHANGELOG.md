# Changelog

## Unreleased

- Documentation: `listPrices` needs a key with `public:billing` (granted only with `public:write`); without it the API answers 403.

## [0.36.0] - 2026-12-31

### Behavior change
- `CampaignVerifyToken.token` is typed `string | null`.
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
- `replyToConversation` with `check_only: true` checks the wording and sends nothing. The answer is a `CheckReplyResult` with `warnings`.
- `updateConversation` takes `status`: `inactive` closes a conversation, `active` reopens it. 409 `CONTACT_OPTED_OUT` when the contact opted out.
- `organization_id` on `listConversations` and `listEmailSuppressions`.
- `ConversationMessage.cost`: what a text you sent cost.
- `listCampaigns` and `listCampaignsPage` take `ended: true`, for the campaigns that are over; each has `ended_at`, and `status` can be `deleted`.
- `Campaign.registration_status`: the same progress as `campaign_status`, in names you can show your clients.
- `getProjectReport` takes the section `errors`: why messages failed, by delivery error code (`ProjectReportErrors`).
- `getWebhookEndpoint(id, { deliveries: 'all' | 'failed' })` adds `recent_deliveries` (`WebhookDelivery`).
- The webhook event `contact_list.status_changed`, with the types `ContactListStatusChangedEvent` and `ContactListStatusChangedPayload`.
- `AddEmailSuppressionsResult.already_suppressed`: addresses that keep an earlier unsubscribe, complaint or bounce.
- `Domain.warnings` on the answer to adding a link domain, `ContactList.field_mapping_complete`, and `usageAmount` (usage only) on usage by initiator.
- The `SendCheckWarning` codes `outside_local_hours` and `numeric_link`.
- `POST /projects/{id}/test` answers `202` with `data.not_queued` for messages not sent or charged (`reason` is `SEND_ENQUEUE_FAILED` or `INSUFFICIENT_BALANCE`); it answers `402` or `503` only when no message was sent.
- `TestProjectResult.not_queued` types that list.
- 409 `ORGANIZATION_PAUSED`: new purchases, registrations and submissions are refused while the organization, or one above it, is paused; nothing is charged. Adding funds still works.
- `503 SEND_ENQUEUE_FAILED` on `POST /projects/{id}/test`: a message could not be queued. That message was not sent or charged, so it is safe to retry. The call answers `503` only when no message was sent; when at least one was, the answer is `202` and the others are in `data.not_queued`, each with a `reason`.
- `502 VETTING_ORDER_UNCONFIRMED` on `POST /brands/{id}/vet`: the registry did not confirm the order, so its fee is held, not lost. Do not retry at once: wait 10 minutes, then order again; that finds the vetting the fee paid for, or returns the fee first.

### Changed
- Writing an email answers within about 40 seconds, or with a 409 `IDEMPOTENCY_CONFLICT` to repeat with the same key; it was about 100.
- An image imported with `usage: email_asset` can be up to 5 MB, and can be WebP. A file for a text stays at 600 KB.
- `paginate` checks filters against the list method. A callback that is given filters in the second argument needs a typed parameter, or the filters inside the callback.
- Email HTML on templates and campaigns can be at most 200 KB; a larger body is a 400. The types say so.

### Fixed
- `paginate` accepts the filters of the list method without a cast, such as `paginate(client.listBrandsPage, { organization_id })`. TypeScript refused them.

## [0.35.0] - 2026-12-28

### Added
- `createCardLink`: a 30-minute link to a page where a person types a card, for an organization with none saved. Needs `public:billing`; card numbers never pass through the API.
- `startSignup` and `getSignup`: open an account before there is an API key. Build the client with `apiKey: null`; `getSignup` takes the sign-up's secret. `startSignup` sends no key and is never retried. A 503 `AGENT_SIGNUP_DISABLED` means sign-ups through the API are turned off. Types `StartSignupRequest`, `StartedSignup`, `Signup`, `SignupStatus`.
- A repeat sign-up can send the current `secret` to restart from another address.
- The answer carries `user_code`: show it to the person, who types it on the confirmation page.
- `addFunds` can fail with 422 `ADD_FUNDS_DAILY_CAP_REACHED`: the key's daily limit, if the person set one; nothing is charged.
- 403 `ORGANIZATION_SUSPENDED`: a key acting for a suspended sub-organization is refused on purchases, registrations and submissions; nothing is charged.
- A key with a daily add-funds limit can turn auto-recharge off; turning it on or changing its amounts is a 403.

### Changed
- The API now caps request arrays (for example 10 `media_ids` on a project, 200 list ids, 49 toll-free `phone_number_ids`, 22 webhook `event_types`) and allows 10 sub-organization creates an hour per key; a longer array is a 400. The spec lists each maximum.
- A parent key can read a sub-organization's email domains, senders, templates and campaigns by id.

## [0.34.0] - 2026-12-28

### Added
- Short code STOP and START reply settings: `optout_reply_prefix`, `optout_reply_suffix`, `optout_keywords`, `optin_reply_prefix`, `optin_reply_suffix` and `optin_keywords` on `updatePhoneNumber` and `PhoneNumberDetail`.
- The webhook event `export.status_changed`, with the types `ExportStatusChangedEvent` and `ExportStatusChangedPayload`.
- `Brand` and `Campaign` `status_updated_at` is typed `string | null`.
- Phone numbers: `listAvailablePhoneNumbers`, `createPhoneNumber` (buys and charges), `getPhoneNumber`, `updatePhoneNumber`, `deletePhoneNumber`, and the `PhoneNumber` fields `description` and `parked_at`.
- Balance: `getBalance`, `updateBalance`, `addFunds` (charges the saved card; `idempotencyKey` is required), `listLedgerEntries`, `listInvoices`.
- Opt-outs: `listOptOuts`, `createOptOut`, `deleteOptOut`, `listOptOutGroups`, `createOptOutGroup`, `updateOptOutGroup`, `deleteOptOutGroup`.
- Domains: `listDomains`, `createDomain` (adds or buys; a purchase requires `idempotencyKey`), `getDomain`, `deleteDomain`, `verifyDomain`.
- `createGeneration` takes `kind: 'email_template'` and answers with `subject`, `preheader` and `html`. An email needs an `idempotencyKey` of your own: the call throws without one, as `addFunds` and a `createDomain` purchase do, because only the same key collects a paid result after a timeout.
- The type `IdempotentRequestOptions`.
- `addFunds`, `createPhoneNumber` and a `createDomain` purchase are not retried automatically on a `5xx`, so the error reaches you. A `429` is still retried with the same key.

### Changed
- `GenerationResult`, `CreateGenerationRequest` and `Charge.product` (now with `phone_number_rental`) each have a new member; an exhaustive check over them needs a case for it.

## [0.33.0] - 2026-12-26

### Behavior change
- Message text containing a public link shortener (bit.ly, tinyurl and similar) or a link to a numeric IP address is now refused with a 400 on project create, edit, schedule and start, conversation replies and drafts. Your own tracking links and all other links are unchanged.

### Added
- `TestProjectResult.test_messages[].test_messages`: on an A/B test, the message sent for each version.
- Drafts (AI replies waiting for approval): `listDrafts`, `getDraft`, `submitDraft`, `approveDraft` (sends a real, charged text), `rejectDraft`. `approveDraft` takes the `updated_at` you read with the draft; a draft rewritten since then is a 409 `DRAFT_CHANGED`.
- `createGeneration` (broadcast texts, or a report summary) and `getProjectReport`.
- Project fields `variants` (A/B test of 2 to 5 versions), `ai_responses_enabled`, `ai_auto_send`, `ai_reply_limit`, `ai_disclosure_enabled`, `goal` and `additional_context`; per-version figures in `getProjectStats`.
- Types for the opt-in `draft.status_changed` and `conversation.status_changed` webhook events.
- `SendCheckWarning.severity`, and the codes `opt_out_missing`, `unicode_characters`, `link_domain_unhealthy` and `link_domain_new`.

### Changed
- `CreateListProjectRequest` is now a type alias: it takes `protocol` and `message_text`, or `variants`.
- The `SendCheckWarning.code` value `link_domain_not_in_samples` was removed; the type accepts codes added later.

## [0.32.0] - 2026-12-23

### Added
- `TestProjectResult.opted_out`: the numbers in a `testProject` request that were not sent to or charged because they have opted out, each `{ phone, message }` with the phone masked. Empty when there are none.
- `testProject` can answer 409 `CONTACT_OPTED_OUT` when every number in the request has opted out. Nothing is sent or charged.

## [0.31.0] - 2026-12-20

### Changed
- BREAKING: `LinkDomainHealth.low_click_carriers` is removed. Read `flags` instead: always present, possibly empty, each `{ carrier, protocol: 'sms' | 'mms' | 'rcs', reason: 'blocked' | 'low_clicks' }`, so a problem names the network and message type. `LinkDomainHealth` also gains `reputation` (`clean`, `listed` or `unknown`: the spam list check result), and `LinkDomainHealthStatus` gains `blocked` (carriers rejected a meaningful share of real sends on that network and message type). `status` precedence is listed, blocked, low_clicks, healthy, unchecked; `checked_at` is when the spam list check last answered. New type `LinkDomainHealthFlag`.

### Added
- `SendCheckWarning.code` gains `link_domain_not_in_samples`: the project's link domain does not appear in the sample messages registered for its 10DLC campaign. A warning, never a block.

## [0.30.0] - 2026-12-18

### Added
- `TrackingDomain.health` (type `LinkDomainHealth`: `status` of `healthy`, `listed`, `low_clicks` or `unchecked`, `checked_at`, and `low_click_carriers`) on every `listTrackingDomains` row, owned and inherited. It is the daily check of how the link domain is doing with carriers.

## [0.29.0] - 2026-12-16

### Added
- `skip_days` (type `SkipDay`, mixin `SkipDaysField`) on `createProject`, `updateProject`, `createEmailCampaign` bodies and on `Project`, `ProjectDetail` and `EmailCampaign` reads: days a project or campaign does not send on, such as holidays and Black Friday. `[]` is off.

## [0.28.0] - 2026-12-15

### Added
- `MediaFile.file_type` and `MediaFileDetail.file_type` (type `MediaFileType`: `image`, `video`, `contact_card`, `document`, `calendar`). `importMedia` now accepts a URL to a contact card (.vcf), PDF (.pdf) or calendar invite (.ics); the extension decides the kind, the file is stored as uploaded, 600 KB or smaller, and `usage` must be `mms`.
- `createContactCard(body, options?)` and `createCalendarInvite(body, options?)` (`POST /media/contact-cards`, `POST /media/calendar-invites`) build the file from fields and return a ready `MediaFileDetail`; types `CreateContactCardRequest`, `ContactCardPhone` and `CreateCalendarInviteRequest`.

## [0.27.1] - 2026-12-14

### Added
- `MediaFile.failure_reason` and `MediaFileDetail.failure_reason`: why a media import failed, in plain language; null unless `status` is `failed`.

## [0.27.0] - 2026-12-12

### Added
- `getProjectSendCheck(id, { at, timezone })` for GET /projects/{id}/send-check: advisory `warnings` (`code`, `message`, `fix`) and a `send_time_hint`. Warnings never block a send. Types `SendCheck`, `SendCheckWarning`, and `GetProjectSendCheckQuery`.
- `ProjectStats.benchmark` (typical delivery and opt-out rates for similar sends, and whether this project's response and clicks were higher than, about the same as, or lower than typical; null until the project is completed and enough organizations have similar sends) and `ProjectStats.reply_topics` (labeled reply counts; null until a reply is labeled).
- `ScheduleProjectResult.warnings` and `send_time_hint`, computed for the scheduled time.
- `EmailCampaignStats.tags`: per-tag `in_audience`, `sent`, `delivered`, and `left_out` figures, each null where it does not apply to the tag's role.
- `listProjectRecipients(id, { limit, cursor, status, search, tag_id })` for GET /projects/{id}/recipients: keyset-paginated (`data.data`, `has_more`, `next_cursor`) rows of `ProjectRecipient`. `ProjectStats.tags` gives per-tag audience, sent, delivered, and failed counts (null when the project uses no tags).
- `StartProjectResult.warnings`: advisory send-check warnings returned when a triggered project starts. They never block the start.
- `Campaign.optout_reply_prefix`, `optout_reply_suffix`, `optin_reply_prefix`, `optin_reply_suffix`, `optout_keywords`, and `optin_keywords`: the custom STOP and START reply text and extra keywords set on a campaign (read-only).

## [0.26.0] - 2026-12-02

### Added
- `verifyWebhookSignature({ payload, signature, timestamp, secret, toleranceSeconds })` checks a webhook delivery against the new `X-Webhook-Signature-V2` header, which signs the `X-Timestamp` header together with the raw body. It resolves `false` for a wrong signature, a missing header, or a timestamp more than `toleranceSeconds` (default 300) from now, so a captured delivery cannot be replayed later. The comparison is constant time and uses Web Crypto, so it runs on Node 20+ and edge runtimes with no dependency. The body-only `X-Webhook-Signature` header is still sent.

## [0.25.1] - 2026-12-01

### Fixed
- `AddEmailSuppressionsRequest.reason` is typed `'manual' | 'unsubscribe'` (default `'manual'`). It was typed `string`, but the API has only ever stored those two values: any other string returned a 500, and now returns a 400 naming the field.

## [0.25.0] - 2026-11-18

### Added
- `TrackedLink` and `link_tracking_links` (up to 3 per message, in tag order: `{tracking_url}`, `{tracking_url_2}`, `{tracking_url_3}`) on `CreateProjectRequest`, `CreateSurveyProjectRequest`, `UpdateProjectRequest`, and `ProjectDetail`. Each link has its own `destination_url`, up to 10 `param_fields`, and `fallback_url`. `link_tracking_destination_url`, `link_tracking_param_field`, and `link_tracking_fallback_url` stay as aliases for the first link; sending them with `link_tracking_links` is a 400.

## [0.24.0] - 2026-11-17

### Breaking
- Breaking: `TriggerReentry` and `Trigger.reentry` are removed. A phone number or email address is sent a triggered project or campaign at most once; the API ignores a sent-back `{ mode: "once" }` and refuses any other value (400 at `trigger.reentry`). Drop the field.
- Breaking: `too_soon` is removed from `AddRecipientResponse.reason`. A repeat is `already_entered` (the person was already sent this item) or `duplicate` (a repeated `occurrence_id`).
- Breaking: `EmailCampaignType` no longer includes `sequence`. A campaign with follow-ups reads `broadcast`; `sequence_id` and `sequence_position` still say where it sits.
- Breaking: `startProject(id, body?, options?)` takes a `StartProjectRequest` body second, as `pauseProject` does; move request options to the third argument.

### Added
- `ProjectCostBreakdownEntry.replies` (`{ messages, segments, cost } | null`): the part of an outbound product that is the automatic STOP, START, and HELP replies, included in the entry's own figures. `null` for inbound products, when there are none, or when an older billing record cannot split them.
- A triggered email campaign accepts `sequence` (follow-ups). Beside `trigger` each `delay_days` is 1 to 365 and counts from the day that person's previous email was sent.
- Trigger start time: `Trigger.start` (`TriggerStart`: `immediate`, the default, or `next_day`, the day after the trigger fired with `delay_minutes` 0). A text project names when with `scheduled_timezone` and `sequence_send_time` ("HH:MM") on `CreateProjectRequest`, `UpdateProjectRequest`, and `ProjectDetail`; an email campaign with `timezone` and `sequence_send_time` on `CreateEmailCampaignRequest` and `EmailCampaign`.
- Tag triggers: `Trigger` gains `{ source: "tag", tag: TriggerTag }` (`tag_ids`, 1-20 manual tags). The first start takes `audience` (`TriggerAudience`: `current_and_new` or `new_only`) on `StartProjectRequest` and `ScheduleEmailCampaignRequest`.
- `Tag.live_triggers` (`TagLiveTrigger[]`: `id`, `name`, `channel`): the started triggered items listening for the tag. `fire_triggers` on `AddTagContactsRequest` (new; `addTagContacts` takes it), `TagContactsByNameRequest`, and `ImportContactListRequest`, defaulting to true for `identifiers` and false for a list or an import; `UntagContactsByNameRequest` (for `untagContacts`) has none. `AddTagContactsCounts.triggers.entered`, `TagContactsQueuedResult.fire_triggers`, and `AudienceContactListImportResult.fire_triggers` report it.
- Text follow-ups: `follow_ups` (`ProjectFollowUps`: 1-9 `ProjectFollowUpStep` of `message_text`, `media_ids`, and `wait` `ProjectFollowUpWait`, with `stop_on_reply` and `stop_on_click`) on `CreateProjectRequest` and `UpdateProjectRequest` (`null` clears); `ProjectDetail.follow_ups` (`ProjectFollowUpsDetail`, media by URL). Broadcast and triggered projects only. `ProjectStats.exited_recipients`.
- Email follow-ups: `CreateEmailSequenceRequest.stop_on_click` and `EmailCampaign.stop_on_click`.
- Email follow-ups can wait hours: `CreateEmailSequenceStepRequest` is now `CreateEmailSequenceDaysStep` (`delay_days` with `send_time`) or `CreateEmailSequenceHoursStep` (`delay_hours`, 1-72), so a step that gives both does not compile. `EmailCampaign.sequence` (`EmailCampaignSequence`, returned by `getEmailCampaign`) lists `EmailSequenceStep` items with `delay_days`, `delay_hours` (`number | null`) and `send_time`; an hour step has `delay_days` and `send_time` null.
- Contact tags: `listTags({ organization_id? })`, `createTag(body)` (a manual tag by `name`, or an activity tag by `activity_event` and optional `within_days`), `renameTag(id, { name })`, `deleteTag(id)`, `addTagContacts(id, body)`, and `removeTagContacts(id, body)` (`GET /tags`, `POST /tags`, `PATCH /tags/{id}`, `DELETE /tags/{id}`, `POST /tags/{id}/contacts`, `DELETE /tags/{id}/contacts`). Contacts are added or removed by `identifiers` (US phone numbers or email addresses, up to 10000) or by `contact_list_id`. `deleteTag` and `removeTagContacts` need an API key with the `public:delete` permission.
- Tagging by name: `tagContacts(body)` (`POST /tags/contacts`) tags contacts with the manual tag of that `name`, creating it when the organization has none (matched ignoring case); the result carries the `tag` and `created`, true only when this call created it. `untagContacts(body)` (`DELETE /tags/contacts`) removes them and never creates a tag (404 `NOT_FOUND` for an unknown name); it needs the `public:delete` permission. Both take `identifiers` or `contact_list_id` and an optional `organization_id`. Types `TagContactsByNameRequest`, `TagContactsByNameResult`, and `UntagContactsByNameResult`.
- `Tag`, `TagKind`, `TagActivityEvent`, `ListTagsQuery`, `CreateTagRequest` (`CreateManualTagRequest | CreateActivityTagRequest`), `RenameTagRequest`, `TagContactsRequest`, `AddTagContactsResult`, `RemoveTagContactsResult`, `DeleteTagResult`, `TagInUseDetails`, `TagInUseSend`, `ProjectTagRef`, and `SendTagFields` types. A 409 `TAG_IN_USE` from `deleteTag` carries `TagInUseDetails` in `error.body.details`.
- `tag_ids` (send to contacts carrying ANY of these tags, in union with the lists), `require_tag_ids` (keep only contacts carrying ALL of them), and `suppression_tag_ids` on `CreateProjectRequest`, `UpdateProjectRequest`, `ProjectDetail`, `Project` (which also names them in `source_tags`, `required_tags`, and `suppression_tags`), `CreateEmailCampaignRequest`, and `EmailCampaign`. A tagged contact is only sent to through a list row the sender can use.
- `tag_ids`, `tag_names`, and `tags_column` on `ImportContactListRequest` tag every contact of an `audience` import.
- `ContactListImportSection.error` and `ContactListEmail.error` (`ContactListImportError`, `{ code, message } | null`): why a failed import side failed, for example `TAG_COLUMN_TOO_MANY_TAGS`, or `IMPORT_FAILED` for an internal failure. Null unless that side's status is `failed`.
- `TagContactsQueuedResult`, `AddTagContactsCounts`, and `RemoveTagContactsCounts` types.

### Changed
- Behavior change: Tagging or untagging by `contact_list_id` is queued, a change made the same day this release was prepared: the API answers 202 with `{ queued: true, job_id }` (by name, plus `tag` and `created`) and no counts; there is no job status endpoint, and the outcome shows as the tag's `member_count` once the job finishes. `AddTagContactsResult`, `RemoveTagContactsResult`, `TagContactsByNameResult`, and `UntagContactsByNameResult` are now unions of the counts and `TagContactsQueuedResult`; narrow on `queued`. The client resolves the 202 like any success.
- Survey projects take `tag_ids`, `require_tag_ids`, and `suppression_tag_ids` like broadcast projects; only triggered projects refuse them. The doc comments said surveys refused them.
- The README states the key permission rule: GET needs `public:read`; POST, PATCH, and PUT need `public:write`; DELETE needs `public:write` and `public:delete`. A write-only key can now write.
- `CreateEmailCampaignRequest.list_ids` is documented as optional when `tag_ids` is set, and `UpdateProjectRequest.contact_list_ids` accepts `[]` while the project keeps a tag.

### Fixed
- Survey projects could not be created: the survey create type required `protocol` and `message_text`, which the API refuses on a survey, and had no `questions`, which it requires, so every survey create was a 400. `CreateProjectRequest` is now a union on `type` of `CreateListProjectRequest` (broadcast), `CreateSurveyProjectRequest` (`campaign_id`, `questions` as `SurveyQuestionInput[]` with `SurveyQuestionOptionInput` response options, the list and tag fields, link tracking, `ai_survey_analysis_enabled`), and `CreateTriggeredProjectRequest`. `UpdateProjectRequest` is now `UpdateMessageProjectRequest | UpdateSurveyProjectRequest`; a survey's `questions` replaces the whole set. A body that mixes a survey's fields with a message's (`message_text`, `protocol`, `media_ids`, `follow_ups`, and the like) no longer compiles.
- `CreateEmailCampaignRequest.sequence` documented a `send_hour` field; the step field is `send_time`.

## [0.23.0] - 2026-11-16

### Added
- `ProjectStats.cost_breakdown` and the `ProjectCostBreakdownEntry` type: `getProjectStats(id)` returns the project's cost per product (`sms_outbound`, `mms_outbound`, `sms_inbound`, `mms_inbound`, and RCS when used), each with `messages`, `segments`, and `cost`, net of refunds and summing to the project total. `messages` is `null` when the billing record cannot state a count.

## [0.22.1] - 2026-11-16

### Changed
- `deleteContactList`, `deleteMedia`, and `removeEmailSuppressions` need an API key with the `public:delete` permission (and `public:write`); other keys get a 403. Keys created before this change keep working. Documentation only: no runtime change.

## [0.22.0] - 2026-11-13

### Added
- `listWebhookEndpoints({ limit?, cursor? })` and `getWebhookEndpoint(id)` read your organization's outbound webhook endpoints (`GET /webhook-endpoints`, `GET /webhook-endpoints/{id}`). Read-only: endpoints and their signing secret are managed in the dashboard. The list is keyset paginated (`{ data, has_more, next_cursor }`) and needs an API key with the `public:read` scope.
- `WebhookEndpoint` and `ListWebhookEndpointsQuery` types. `failing_since` is the start of the current run of failed deliveries (`null` while healthy); `disabled_reason` is `consecutive_failures` after 3 days with no successful delivery, and is cleared when the endpoint is re-enabled.

## [0.21.0] - 2026-11-13

### Added
- `pauseEmailCampaign(id)` pauses a scheduled, compiling, or sending email campaign (`POST /email/campaigns/{id}/pause`). The `pause_reason` is `api`, and the platform never resumes an `api` pause by itself.
- `resumeEmailCampaign(id, { resume_at }?)` resumes a paused campaign now, or at `resume_at` when it is more than a minute ahead (`POST /email/campaigns/{id}/resume`). It can return `409 SENDING_PAUSED` or `409 EMAIL_CAMPAIGN_TEST_REQUIRED`.
- `ResumeEmailCampaignInput` type, and `EmailCampaign` gains `resume_at` (the time a planned resume will happen, or `null`).

### Changed
- The `pause_reason` doc comment no longer lists `provider_error`; the API no longer returns it.

## [0.20.0] - 2026-11-12

### Added
- Triggered projects and email campaigns: items with no contact list whose recipients arrive when a trigger fires. New `Trigger` type (a union on `source`: `api`, `donation`, or `event`), with `TriggerDonation`, `TriggerEvent`, and `TriggerReentry`.
- `startProject(id)` starts or resumes a triggered project and `endProject(id)` ends it for good (`POST /projects/{id}/start` and `/end`).
- `addProjectRecipient(id, body)` and `addEmailCampaignRecipient(id, body)` add one recipient and resolve with `AddRecipientResponse`: `queued` (with `send_at`) or `already_entered` (with `reason`). `occurrence_id` makes a retry of the same event a no-op.
- `createProjectHook(id)` and `createEmailCampaignHook(id)` mint the inbound hook URL (`TriggerHookResponse`); the URL is shown once and replaces any previous one.
- `endEmailCampaign(id)` ends a triggered email campaign (`POST /email/campaigns/{id}/end`). Start one with `scheduleEmailCampaign(id)` and no `scheduled_at`.
- `CreateProjectRequest` is now a union: the existing list-based request, or `CreateTriggeredProjectRequest` (`type: 'triggered'`, `trigger`, no list ids). `ProjectType` gains `'triggered'`; `UpdateProjectRequest` and `ProjectDetail` gain `trigger`; `ProjectStatsRow` gains `waiting_recipients` and `skipped_recipients`.
- `CreateEmailCampaignRequest` gains `trigger`, and `list_ids` is optional when a trigger is given. `EmailCampaign` gains `type` (`broadcast`, `sequence`, or `triggered`) and `trigger`.

## [0.19.0] - 2026-11-10

### Breaking
- Breaking: `startEmailListImport` is removed, with `StartEmailListImportRequest`, `EmailListImport`, and `EmailListImportSummary`, because `POST /email/lists/import` no longer exists. `EmailListImportConsentSource` is now `ContactListConsentSource`. Use `importContactList` instead:
  - `name` becomes `list_name`, now required.
  - The `mapping` entry whose value is `email` becomes `email_column`; the email column is no longer detected automatically.
  - Other `mapping` entries become `merge_tags` (`first_name`, `last_name`, `address`, `address_line_2`, `city`, `state`, `zip`, `custom_fields`).
  - `email_domain_id` and `acquired` carry over unchanged; `consent` is now optional (allowed only for an audience list with an `email_column`).
  - Poll `getContactList(list_id)` for both sides: `import` is the phone side and `email.status` is the email side.
- Breaking: the `/email/lists` family is removed from the API (404, not deprecated), so these methods and types are removed: `listEmailLists`, `getEmailList`, `createEmailList`, `listEmailListContacts`, `addEmailListContacts`, `EmailList`, `EmailListCounts`, `EmailListSourceType`, `EmailConsentAttestation`, `ListEmailListsQuery`, `CreateEmailListRequest`. Migrate to the one list family on `/contact-lists`:
  - `listEmailLists` becomes `listContactLists({ channel: 'email' })` (or `'all'`); each row's email fields are under `email`.
  - `getEmailList(id)` becomes `getContactList(id)`; read the email fields under `email` (`email.status`, `email.counts`, `email.quality_grade`).
  - `createEmailList` and `addEmailListContacts` have no replacement: an email list is a contact list, and addresses reach it only through `importContactList` with `email_column` (a CSV import creates the list). `ListEmailContactsQuery`, `EmailListContact`, `EmailContactInput`, `EmailContactStatus`, `BulkUpsertResult`, and `RemoveEmailContactsResult` are removed with them.
  - `listEmailListContacts` has no replacement: read the counts with `getContactList(id)` (`email.counts`) and the unsubscribes and bounces with `listEmailSuppressions`.
- Breaking: `ContactListImportResult` is a union on `purpose`. A `do_not_contact` result has no `list_id` and no `imported_via_api`, so check `purpose` before reading `list_id`.

### Added
- `importContactList` is the one list import, for phones, emails, or both. `ImportContactListRequest` gains `purpose` (`audience` or `do_not_contact`), `email_column`, `consent`, `email_domain_id`, and `acquired`; `phone_column` is now optional (send it, `email_column`, or both). The result gains `purpose`, `channels`, and `email_import`.
- `ContactList` and `ContactListDetail` report `channels` (`text`, `email`) and `email` (a `ContactListEmail`, or null when the list has no email side).
- `listContactLists` accepts `channel` (`text`, the default, `email`, or `all`).

### Changed
- `deleteContactList` documents that it removes the list's emails too.

## [0.18.0] - 2026-10-31

### Added
- `getProjectSurveyResults(id)` returns topline survey results for a survey project (`GET /projects/{id}/survey-results`), with `ProjectSurveyResults`, `SurveyQuestionResult`, and `SurveyOptionResult` types. Non-survey projects return a 409 `NOT_A_SURVEY` error.
- `replyToConversation` accepts `media_ids` (one media library id) to send the reply as an MMS, and `text` is now optional when a media id is given.
- Phone number records document when the organization acquired the number; a number released and bought again is a new record with a new `id`.

### Changed
- `getProjectThroughput` and its types now report recipients per carrier and how long AT&T takes; `will_pause` is always false and `estimated_send_days` is always 1, kept for compatibility.
- Past a brand's T-Mobile daily limit, T-Mobile recipients send at a reduced rate instead of pausing; only a carrier rejection pauses the project. `daily_cap_bypass` now skips the reduced rate.
- Resuming a `brand_daily_cap` pause with `scheduleProject` without a `scheduled_at` tries T-Mobile again at the reduced rate.

## [0.17.1] - 2026-10-13

### Changed
- The T-Mobile daily cap and AT&T limits are documented in message parts, so a two-part text counts twice.

## [0.17.0] - 2026-10-10

### Added
- `updateProject` accepts `channel`, `brand_id`, `campaign_id`, and `toll_free_verification_id` to change a project's sending setup.
- `ProjectChannel` includes `short-code`.

### Fixed
- `updateProject` documents that paused projects are editable and that an edit moves the project to `awaiting_test`.

## [0.16.0] - 2026-10-07

Previously published baseline: `pauseProject` (`POST /projects/{id}/pause`).
