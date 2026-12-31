# @political-comms/sdk

TypeScript SDK for the [Political Comms](https://politicalcomms.com/) REST API. Direct-to-carrier political texting for campaigns, PACs, advocacy organizations, fundraisers, and elected officials.

Zero runtime dependencies. Uses native fetch. Node 20 or later.

The full API reference lives at [docs.politicalcomms.com](https://docs.politicalcomms.com/api-reference/introduction) and the OpenAPI 3.1 specification at [politicalcomms.com/openapi.json](https://politicalcomms.com/openapi.json).

## Install

```bash
npm install @political-comms/sdk
```

## Authentication

Requests authenticate with an API key in the `X-API-Key` header. Keys are created in the dashboard under Admin > Settings > API and webhooks and are prefixed `pc_live_`.

Set the key in the environment:

```bash
export POLITICAL_COMMS_API_KEY=pc_live_...
```

```ts
import { PoliticalCommsClient } from '@political-comms/sdk';

const client = new PoliticalCommsClient();
```

Or pass it to the constructor:

```ts
const client = new PoliticalCommsClient({ apiKey: 'pc_live_...' });
```

### No account yet

An agent can open one for a person. No key is needed, and nothing works until that person confirms by email.

```ts
const signups = new PoliticalCommsClient({ apiKey: null });
const { data: started } = await signups.startSignup({
  email: 'dana@example.org',
  organization_name: 'Example Committee',
  first_name: 'Dana',
  last_name: 'Reyes',
});
// Lost the email? Call startSignup again with { secret: started.secret }.
// Show the person started.user_code: the page the email opens asks for it.
// Store started.id and started.secret. Then check about once a minute:
const { data: signup } = await signups.getSignup(started.id, started.secret);
// The first 'ready' answer holds signup.api_key, one time only, for 7 days after they confirm.
```

A 503 `AGENT_SIGNUP_DISABLED` means sign-ups through the API are turned off.

## Quickstart

Verify the credential, then run the standard send workflow: create a project, send yourself a test, and schedule it.

```ts
import { PoliticalCommsClient } from '@political-comms/sdk';

const client = new PoliticalCommsClient();

// 1. Verify the credential.
const orgs = await client.listOrganizations();
console.log(orgs.data.map((o) => o.display_name));

// 2. Create a project.
const created = await client.createProject({
  organization_id: 'org_...',
  brand_id: 'brand_...',
  campaign_id: 'camp_...',
  phone_number_ids: ['pn_...'],
  name: 'GOTV reminder',
  protocol: 'sms',
  contact_list_ids: ['cl_...'],
  message_text: 'Polls are open until 8pm. Find your polling place: {link}',
});
const projectId = created.data.id!;

// 3. Send a test to yourself.
await client.testProject(projectId, {
  test_contacts: [{ phone: '+15555550100' }],
});

// 4. Schedule the send.
await client.scheduleProject(projectId, {
  scheduled_at: '2026-11-03T09:00:00',
  scheduled_timezone: 'America/New_York',
  // Optional. Past a brand's T-Mobile daily limit, T-Mobile recipients send at
  // a reduced rate; set this to skip the reduced rate and send them at full
  // speed. A carrier rejection still pauses the project, and rejected messages
  // are still billed. Defaults to false.
  // daily_cap_bypass: true,
});
```

A test does not send to or charge for a number that has opted out: the response lists it in `opted_out`, and a 409 `CONTACT_OPTED_OUT` means every number in the request has opted out. Messages that could not be queued, or that the balance does not cover, are not charged and are listed in `not_queued` with a `reason`.

A test, or any send, can also target a test phone number such as `+12025550101` (any number ending 555-0100 through 555-0199) to get a fixed delivered or failed outcome without texting a real phone. See [Test phone numbers](https://docs.politicalcomms.com/api-reference/testing).

One method exists per API operation:

- Organizations: `listOrganizations`, `createOrganization`, `getOrganization`, `updateOrganization`, `getHierarchy`
- Brands: `listBrands`, `createBrand`, `getBrand`, `updateBrand`, `deleteBrand`, `submitBrand`, `vetBrand`
- 10DLC campaigns: `listCampaigns`, `createCampaign`, `getCampaign`, `updateCampaign`, `deleteCampaign`, `submitCampaign`, `deactivateCampaign`, `getCampaignThroughput`
- Campaign Verify requests: `listCampaignVerifyRequests`, `createCampaignVerifyRequest`, `getCampaignVerifyRequest`, `updateCampaignVerifyRequest`, `deleteCampaignVerifyRequest`, `submitCampaignVerifyRequest`, `renewCampaignVerifyRequest`, `verifyCampaignVerifyRequestPin`, `resendCampaignVerifyRequestPin`
- Toll-free verifications: `listTollFreeVerifications`, `createTollFreeVerification`, `getTollFreeVerification`, `updateTollFreeVerification`, `deleteTollFreeVerification`, `submitTollFreeVerification`
- Numbers and tracking domains: `listPhoneNumbers`, `listTrackingDomains`
- Contact lists and uploads: `listContactLists`, `getContactList`, `listContactListMembers`, `createUpload`, `importContactList`, `analyzeContactList`, `downloadContactList`, `deleteContactList`
- People and segments: `listPeople`, `listPersonTimeline`, `listSegments`, `createSegment`, `previewSegment`, `getSegment`, `updateSegment`, `deleteSegment`
- Tags: `listTags`, `createTag`, `renameTag`, `deleteTag`, `addTagContacts`, `removeTagContacts`, `tagContacts`, `untagContacts`
- Media: `listMedia`, `importMedia`, `createContactCard`, `createCalendarInvite`, `getMedia`, `deleteMedia`
- Projects: `listProjects`, `createProject`, `estimateProject`, `getProject`, `updateProject`, `deleteProject`, `testProject`, `approveProject`, `rejectProject`, `scheduleProject`, `unscheduleProject`, `pauseProject`, `startProject`, `endProject`, `copyProject`, `addProjectRecipient`, `listProjectRecipients`, `createProjectHook`, `getProjectSendCheck`, `getProjectThroughput`
- Project results: `getProjectStats`, `getAllProjectStats`, `getProjectSurveyResults`, `getProjectReport`
- Text templates: `listTextTemplates`, `createTextTemplate`, `getTextTemplate`, `updateTextTemplate`, `deleteTextTemplate`
- Conversations and drafts: `listConversations`, `getConversation`, `updateConversation`, `listConversationMessages`, `replyToConversation`, `listDrafts`, `getDraft`, `submitDraft`, `approveDraft`, `rejectDraft`, `createGeneration`
- Usage, prices and exports: `getMessageStats`, `getLedgerUsage`, `getLedgerUsageByInitiator`, `listPrices`, `listExports`, `createExport`, `getExport`
- Webhook endpoints: `listWebhookEndpoints`, `createWebhookEndpoint`, `getWebhookEndpoint`, `updateWebhookEndpoint`, `deleteWebhookEndpoint`, `rotateWebhookEndpointSecret`, `testWebhookEndpoint`
- Email domains and senders: `listEmailDomains`, `createEmailDomain`, `getEmailDomain`, `verifyEmailDomain`, `deleteEmailDomain`, `listEmailSenders`, `createEmailSender`, `getEmailSender`, `updateEmailSender`, `deleteEmailSender`
- Email campaigns: `listEmailCampaigns`, `createEmailCampaign`, `getEmailCampaign`, `updateEmailCampaign`, `deleteEmailCampaign`, `copyEmailCampaign`, `testEmailCampaign`, `approveEmailCampaign`, `scheduleEmailCampaign`, `unscheduleEmailCampaign`, `pauseEmailCampaign`, `resumeEmailCampaign`, `endEmailCampaign`, `addEmailCampaignRecipient`, `listEmailCampaignRecipients`, `createEmailCampaignHook`, `getEmailCampaignStats`, `getEmailCampaignReport`
- Email templates and suppressions: `listEmailTemplates`, `createEmailTemplate`, `getEmailTemplate`, `updateEmailTemplate`, `deleteEmailTemplate`, `testEmailTemplate`, `listEmailSuppressions`, `addEmailSuppressions`, `removeEmailSuppressions`

## Paging

Ten lists (`listOrganizations`, `listBrands`, `listCampaigns`, `listTrackingDomains`,
`listPhoneNumbers`, `listTollFreeVerifications`, `listContactLists`, `listTags`, `listMedia`,
`listProjects`) return the whole list as an array. Each has a page method beside it, with `Page`
added to the name, that takes the same filters plus `limit` (1-200) and `cursor` and returns
`{ data, has_more, next_cursor }`. Leave `cursor` out for the first page. Every other list pages
through its own method.

`paginate` walks every page of any list that takes a cursor and yields the rows:

```ts
for await (const brand of client.paginate(client.listBrandsPage, { limit: 200 })) {
  console.log(brand.brand_name);
}

// The second argument takes the list's own filters.
for await (const brand of client.paginate(client.listBrandsPage, { organization_id: orgId })) {
  console.log(brand.status);
}

// A list under an id: wrap the call, and put its filters inside.
for await (const person of client.paginate((query) => client.listContactListMembers(listId, query))) {
  console.log(person.phone, person.opted_out);
}
```

## Register to send

A brand, a campaign, a toll-free verification and a Campaign Verify request all work the same
way: `create...` saves a draft, `update...` changes it, and `submit...` sends it for review.
`submitBrand`, `vetBrand` (with `type: 'external'`), `submitCampaign` and
`submitCampaignVerifyRequest` charge the organization's balance, and return what the call cost in
`charge`, beside `data`.

```ts
const { data: brand } = await client.createBrand({ company_name: 'Smith for Senate Committee' });
await client.updateBrand(brand.id, { ein: '12-3456789', vertical: 'POLITICAL' /* ... */ });

const submitted = await client.submitBrand(brand.id); // charges the registration fee
console.log(submitted.data.status, submitted.data.status_reason, submitted.charge);
```

To follow the review, read the resource again or subscribe a webhook endpoint to
`brand.status_changed`, `campaign.status_changed`, `campaign_verify_request.status_changed` or
`toll_free_verification.status_changed`. `contact_list.status_changed` reports the end of a
contact list import, and `export.status_changed` an export; call
`getExport` for its download link. A campaign can send only once its `sendable` is true.

## Skip holidays and busy days

`skip_days` on `createProject`, `updateProject` and `createEmailCampaign` (and on reads) is an
array of `SkipDay` keys such as `'christmas_day'` or `'black_friday'`. `[]`, the default, is off;
an unknown key is a 400 naming it. Nothing from the project or campaign sends on those dates:
what is due goes on the next day that is not skipped. Election Day is never on the list.

```ts
await client.updateProject('proj_1', { skip_days: ['christmas_eve', 'christmas_day', 'black_friday'] });
```

## Create a survey

A survey sends `questions` instead of a message, so it takes no `protocol` or `message_text`
(the types refuse them). Questions are numbered `sequence` 1..N, the first is the `intro`, and
only recipients who reply move on. A `multiple_choice` question takes 2-9 `response_options`
(the digit a recipient texts); `next_sequence` and `no_match_sequence` branch forward. A survey
needs `campaign_id`, takes lists and tags like a broadcast, and never takes follow-ups.

```ts
const { data: survey } = await client.createProject({
  type: 'survey',
  organization_id: 'org_1',
  campaign_id: 'camp_1',
  name: 'Primary intent',
  phone_number_ids: ['pn_1'],
  contact_list_ids: ['cl_1'],
  questions: [
    { sequence: 1, question_type: 'intro', question_text: 'Hi {first_name|there}, 2 quick questions? Reply STOP to opt out.' },
    {
      sequence: 2,
      question_type: 'multiple_choice',
      question_text: 'Will you vote in the primary? Reply 1 Yes, 2 No.',
      response_options: [
        { value: 1, label: 'Yes', next_sequence: 4 },
        { value: 2, label: 'No' },
      ],
      no_match_sequence: 3,
    },
    { sequence: 3, question_type: 'open_ended', question_text: 'What issue matters most to you?' },
    { sequence: 4, question_type: 'outro', question_text: 'Thanks for your time!' },
  ],
});

// updateProject(id, { questions }) replaces the whole set; getProject returns it as `questions`.
const { data: results } = await client.getProjectSurveyResults(survey!.project_id!);
```

## Triggered projects and campaigns

A triggered text project or email campaign has no contact list. Recipients arrive one at a
time when its `trigger` fires. A phone number or email address is sent a triggered project
or campaign at most once. The first message goes `start: 'immediate'` (the default, after
`delay_minutes`) or `start: 'next_day'`: the day after the trigger fired at the project's
`sequence_send_time` in its `scheduled_timezone` (a campaign's `timezone`), with
`delay_minutes` 0. It stays active until paused or ended. A trigger `source` is `donation`
(a connected WinRed or Anedot list), `event` (a text link click, text reply, email open,
email click, or email reply in another project or campaign), `tag` (a contact was tagged;
see below), or `api` (you add the recipient, or a tool POSTs to the inbound hook URL).

```ts
const { data: project } = await client.createProject({
  type: 'triggered',
  organization_id: 'org_1',
  phone_number_ids: ['pn_1'],
  name: 'Donor thank-you',
  protocol: 'sms',
  message_text: 'Thanks {first_name}, your ${amount} gift matters.',
  trigger: {
    source: 'donation',
    donation: { integrations: [{ provider: 'winred', id: 'int_1' }], gift: 'one_time' },
    delay_minutes: 10,
  },
});

await client.testProject(project!.project_id!, { test_contacts: [{ phone: '+12025550141' }] });
await client.startProject(project!.project_id!);

// source: 'api' triggers: add one recipient. occurrence_id makes a retry of the same event a no-op.
const { data } = await client.addProjectRecipient(id, {
  phone_number: '+12025550141',
  fields: { first_name: 'Ada', amount: 25 },
  occurrence_id: 'evt_123',
});
if (data.status === 'queued') console.log('sends at', data.send_at);
else console.log('skipped:', data.reason); // duplicate | already_entered

const { data: hook } = await client.createProjectHook(id); // hook.hook_url (or hook.endpoint_url + hook.secret in X-Hook-Secret), shown only once
await client.endProject(id); // final: recipients still waiting are not sent
```

Email campaigns work the same way: `createEmailCampaign({ ..., trigger })` with no `list_ids`,
`scheduleEmailCampaign(id)` with no `scheduled_at` to start, then `addEmailCampaignRecipient`,
`createEmailCampaignHook`, and `endEmailCampaign`. While paused, new recipients are refused
with a 409, not queued. Opted-out phone numbers and suppressed addresses are never sent to
(409 `CONTACT_OPTED_OUT` or a 422).

### Trigger on a tag

`source: 'tag'` fires when a contact is newly tagged with any of `tag.tag_ids` (1-20 manual
tags): a tagged phone enters a triggered project, a tagged email address a triggered
campaign. Re-tagging a contact that already carries the tag never fires. The first start
asks who to send to: `current_and_new` (everyone carrying the tag now, entered in the
background, plus everyone tagged later) or `new_only`.

```ts
const { data: welcome } = await client.createProject({
  ...projectSetup,
  type: 'triggered',
  message_text: 'Welcome aboard, {first_name}!',
  trigger: { source: 'tag', tag: { tag_ids: [volunteersTagId] }, start: 'next_day' },
  scheduled_timezone: 'America/New_York',
  sequence_send_time: '10:00',
});
await client.startProject(welcome!.project_id!, { audience: 'new_only' });
// Email: scheduleEmailCampaign(id, { audience: 'new_only' }).
```

Once a tag has a live trigger, tagging contacts into it MESSAGES them. `listTags` shows each
tag's `live_triggers`; `addTagContacts`, `tagContacts`, and `importContactList` take
`fire_triggers` (default true for `identifiers`, false for a `contact_list_id` or an
import), and a 200 reports `triggers.entered`.

## Contact cards and calendar invites

Build a contact card (.vcf) or a calendar invite (.ics) from fields. The file is ready
immediately; its `media_id` goes in `media_ids`. Nothing is charged for creating one.
Contact cards are supported on nearly every phone; some phones show a calendar invite as a
file or a link.

```ts
const card = await client.createContactCard({
  first_name: 'Dana',
  organization: 'Rivera for State Senate',
  phones: [{ number: '+15551234567', type: 'work' }],
});
await client.replyToConversation(conversationId, {
  text: 'Save our office number',
  media_ids: [card.data.media_id],
});
```

`createCalendarInvite({ title, starts_at, ends_at })` takes ISO 8601 times with an offset or
`Z`; the event is an exact instant, shown in each recipient's own time zone.

## Tracked links

A text project can carry up to three tracked links per message. `link_tracking_links` is
ordered: the first entry answers `{tracking_url}`, the second `{tracking_url_2}`, the third
`{tracking_url_3}`. Each link has its own destination and up to ten per-recipient
`param_fields` (`phone` or a contact field name). `link_tracking_destination_url`,
`link_tracking_param_field` and `link_tracking_fallback_url` remain as aliases for the first
link; do not send them together with `link_tracking_links`.

```ts
await client.createProject({
  // ...
  message_text: 'Vote: {tracking_url} Volunteer: {tracking_url_2}',
  link_tracking_enabled: true,
  link_tracking_domain_id: 'td_...',
  link_tracking_links: [
    { destination_url: 'https://example.org/vote?v={voter_id}', param_fields: ['voter_id'] },
    { destination_url: 'https://example.org/volunteer', param_fields: ['phone'] },
  ],
});
```

## Follow-ups

Any broadcast or triggered text project can send up to 9 follow-up texts after its first
message (surveys cannot). Each waits `{ unit: 'days', amount: 1-365 }`, sent at the
project's `sequence_send_time` in its `scheduled_timezone` (required in the same write), or
`{ unit: 'hours', amount: 1-72 }`. A person stops getting them when they reply
(`stop_on_reply`), click a tracked link (`stop_on_click`), or opt out; at least one of the
two flags must be true. Each follow-up is charged when it sends, and a person whose first
message failed gets none. Follow-ups are locked once the project starts (409); send
`follow_ups: null` before then to clear them.

```ts
await client.createProject({
  ...projectSetup,
  contact_list_ids: [listId],
  message_text: 'Early voting starts Monday.',
  follow_ups: {
    steps: [
      { message_text: 'Find your polling place: https://example.org/vote', wait: { unit: 'days', amount: 2 } },
      { message_text: 'Polls close at 7 tonight.', wait: { unit: 'hours', amount: 6 } },
    ],
    stop_on_reply: true,
    stop_on_click: true,
  },
  scheduled_timezone: 'America/Chicago',
  sequence_send_time: '09:00',
});
```

Email campaigns take follow-ups as `sequence` (`steps` of `template_id` with either `delay_days`
and `send_time`, or `delay_hours` (1 to 72) alone, with `stop_on_reply` and `stop_on_click`); a
step that gives both is a type error and a 400. Such a campaign reads `type: 'broadcast'`, and
`getEmailCampaign` returns `sequence.steps[]` with `delay_days`, `delay_hours` and `send_time` (an
hour step has `delay_days` and `send_time` null). On a broadcast an hour step still respects the
campaign's send window. A triggered email campaign can have follow-ups too: beside a `trigger`,
each person's day follow-up goes `delay_days` (1 to 365) after the calendar day their own previous
email was sent, in the campaign's `timezone`, and an hour follow-up goes `delay_hours` after the
moment it was.

## Tags

A tag labels a contact (a phone number or an email address) inside one organization.
Manual tags have members you add and remove; activity tags (`donated`, `clicked`,
`responded`, `sent`, optionally within the last `within_days` days) apply by themselves
and are evaluated when a send compiles.

The simplest way to tag is by name: `tagContacts` finds the manual tag with that name
(ignoring case) or creates it, and `created` says which happened, so a misspelled name
that made a new tag is easy to catch. `untagContacts` takes the same body and never
creates a tag. Sends refer to tags by id, so keep the returned `tag.id`.

Tagging by `identifiers` answers with counts (`added` or `removed`, `invalid`). Tagging a
whole list by `contact_list_id` runs in the background: the call answers 202 with
`{ queued: true, job_id }` and no counts (by name, the `tag` and `created` too, since the
tag is created immediately). There is no job status endpoint; the outcome shows as the
tag's `member_count` on `listTags` once the job finishes. Narrow the result on `queued`.

```ts
const { data: tagged } = await client.tagContacts({ name: 'Volunteers', identifiers: ['(202) 555-0101', 'ada@example.org'] });
const tag = tagged.tag; // tagged.created is true when this call created it
const { data: job } = await client.addTagContacts(tag.id, { contact_list_id: listId }); // every active phone and subscribed address
if (job.queued) console.log(job.job_id); // a list is tagged in the background: no counts
const { data: donors } = await client.createTag({ activity_event: 'donated', within_days: 90 });

await client.createProject({
  ...projectSetup, // organization_id, name, protocol, message_text, phone_number_ids, brand_id, campaign_id
  contact_list_ids: [listId],
  tag_ids: [tag.id],               // also send to contacts carrying ANY of these
  require_tag_ids: [donors.id],    // keep only contacts carrying ALL of these
  suppression_tag_ids: [staffTagId], // leave these out of this send
});
```

`createProject` and `updateProject` (broadcast and survey projects alike) and
`createEmailCampaign` take the three tag fields; a campaign needs `list_ids` or `tag_ids`. A tagged contact is only sent to through a list
row the sender can use: a tagged phone must be on a live list the project's sender can use
(unscoped, or scoped to the project's own brand, toll-free number, or short code), and a
tagged address must be subscribed on a list the sending domain can use. Opt-outs and
unsubscribes always apply. `importContactList` can tag an `audience` import with
`tag_ids`, `tag_names`, or `tags_column`. `deleteTag`, `removeTagContacts`, and `untagContacts` need the
`public:delete` permission; a 409 `TAG_IN_USE` from `deleteTag` lists the live sends using
the tag in `error.body.details` (`TagInUseDetails`).

## Webhook endpoints

Create and manage the endpoints that receive your events. `createWebhookEndpoint` and
`rotateWebhookEndpointSecret` are the only calls that return the signing secret, so store it
then. The API does not replay either one by idempotency key: if you lose the create response,
find the endpoint with `listWebhookEndpoints` and rotate its secret. `testWebhookEndpoint` sends
one sample event. `failing_since` is the start of the current run of failed deliveries (`null`
while healthy), and `disabled_reason` is `consecutive_failures` when the platform switched an
endpoint off after 3 days of failures, over at least 3 events, with no successful delivery.
`getWebhookEndpoint(id, { deliveries: 'failed' })` adds its failed deliveries of the last 7 days.
Creating and updating an endpoint need a key with `public:read` as well as `public:write`.
Re-enabling the endpoint
(`updateWebhookEndpoint(id, { enabled: true })`) clears both. `WebhookEventType` lists every
event.

```ts
const { data: endpoint } = await client.createWebhookEndpoint({
  name: 'Main',
  url: 'https://example.org/webhooks',
  event_types: ['message.replied', 'brand.status_changed'],
});
await saveSecret(endpoint.secret);
```

```ts
const { data: page } = await client.listWebhookEndpoints({ limit: 100 });
for (const endpoint of page.data) {
  if (!endpoint.enabled || endpoint.failing_since) console.log(endpoint.name, endpoint.disabled_reason);
}
```

## Verify a webhook

Every delivery carries `X-Timestamp` and `X-Webhook-Signature-V2`, an HMAC-SHA256 of
`<timestamp>.<raw body>` keyed with the endpoint's signing secret. `verifyWebhookSignature`
checks the signature in constant time and refuses a delivery whose timestamp is more than
five minutes from now, so a captured delivery cannot be replayed. Pass the body exactly as
received, before any JSON parsing.

```ts
import express from 'express';
import { verifyWebhookSignature } from '@political-comms/sdk';

const app = express();

app.post('/webhooks', express.raw({ type: 'application/json' }), async (req, res) => {
  const valid = await verifyWebhookSignature({
    payload: req.body,
    signature: req.get('X-Webhook-Signature-V2'),
    timestamp: req.get('X-Timestamp'),
    secret: process.env.WEBHOOK_SECRET!,
  });
  if (!valid) return res.sendStatus(401);

  const event = JSON.parse(req.body.toString('utf8'));
  res.sendStatus(200);
});
```

## Conversations

A conversation is one thread between one of your sending numbers and one
contact, created by a project send. The API never creates a conversation; it
replies inside an existing one, from the same number, on the same project.
`listConversations` and `listConversationMessages` are keyset paginated like
the email endpoints.

```ts
// Reply to an inbound message.message.replied webhook.
await client.replyToConversation(conversationId, { text: 'Thanks for reaching out!' }, {
  idempotencyKey: 'reply-' + messageId,
});

// Reply with media (image, video, contact card, PDF or calendar invite) from the media library (one flat-rate MMS).
await client.replyToConversation(conversationId, { text: 'Here is the flyer', media_ids: [mediaId] });

// Check the wording first: sends nothing and is free.
const { data: check } = await client.replyToConversation(conversationId, { text: 'Thanks!', check_only: true });
for (const warning of check.warnings) console.log(warning.message, warning.fix);

// Close it; a reply from the contact reopens it. `status: 'active'` reopens it yourself.
await client.updateConversation(conversationId, { status: 'inactive' });

// Recover inbound messages missed while a webhook endpoint was down.
const { data: page } = await client.listConversations({ updated_since: lastSeenAt });
for (const conversation of page.data) console.log(conversation.conversation_id, conversation.status);
```

## AI replies, A/B tests, and generated text

A broadcast can test 2 to 5 versions of its message (`variants`), and have AI write a reply
to each person who texts back (`ai_responses_enabled`). Replies wait as drafts until approved,
unless you turn on `ai_auto_send` with `ai_reply_limit`. Everything is off unless you turn it on.

```ts
await client.createProject({
  organization_id: 'org_123',
  name: 'Early vote',
  campaign_id: 'camp_123',
  brand_id: 'brand_123',
  phone_number_ids: ['pn_123'],
  contact_list_ids: ['cl_123'],
  protocol: 'sms',
  variants: [{ message_text: 'Early voting starts Monday.' }, { message_text: 'Vote early, starting Monday.' }],
  ai_responses_enabled: true,
  goal: 'Get a plan to vote',
});

const { data: page } = await client.listDrafts({ status: 'pending' });
for (const draft of page.data) {
  // Sends a real, charged text; rejectDraft dismisses it. updated_at says which wording you read:
  // a draft rewritten since then is a 409 DRAFT_CHANGED and nothing is sent.
  await client.approveDraft(draft.draft_id, { updated_at: draft.updated_at });
}

// Or queue a reply your own AI wrote for approval.
await client.submitDraft({ conversation_id: 'conv_123', text: 'Polls are open 7 to 8.', model: 'our-assistant' });

// Text written on request; nothing is stored or sent.
const { data: written } = await client.createGeneration({
  kind: 'broadcast',
  goal: 'Get supporters to vote early',
  protocol: 'sms',
});

const { data: report } = await client.getProjectReport('proj_123'); // reply insights and per-version figures
```

`submitDraft`, `approveDraft` and `rejectDraft` return the draft. A key without `public:read` gets it with
`in_reply_to.text` and `audit` set to `null`.

The `draft.status_changed` and `conversation.status_changed` webhook events (switched on per
endpoint) say when a draft is waiting, rewritten, sent or rejected, and when a reply needs a person. They
carry ids and statuses only; `DraftStatusChangedEvent` and `ConversationStatusChangedEvent` type them.

Message text with a public link shortener (such as bit.ly) or a link to a numeric IP address is
refused with a 400. Your own tracking links and other links are not affected.

## Phone numbers and domains

```ts
const { data: found } = await client.listAvailablePhoneNumbers({ area_code: '512' });
// Buys the number and charges the balance.
await client.createPhoneNumber(
  { numbers: [found[0].number], campaign_id: 'camp_123' },
  { idempotencyKey: orderId },
);

await client.createDomain({ domain: 'go.example.org', purpose: 'link' }); // then publish dns_records
await client.verifyDomain('dom_123');

// Buying a domain: ask the price, then confirm it with a key of its own.
const order = { domain: 'example.org', purchase: true, uses: { link: 'go' } } as const;
const { data: quote } = await client.createDomain(order);
if (quote.status === 'quote' && quote.total) {
  await client.createDomain({ ...order, expected_total: quote.total }, { idempotencyKey: purchaseId });
}
```

If a purchase times out, send the same body with the same key; it never charges twice.

## Balance, ledger, and invoices

```ts
const { data: balance } = await client.getBalance();
// Charges the saved card. Store the key first and keep it until an answer settles the payment.
await client.addFunds({ amount: 100 }, { idempotencyKey: paymentId });
await client.updateBalance({ auto_recharge: { enabled: true, threshold: 100, target: 500 } });

for await (const entry of client.paginate(client.listLedgerEntries, { type: 'usage', limit: 200 })) {
  console.log(entry.created_at, entry.amount);
}
const { data: invoices } = await client.listInvoices();
```

`addFunds`, `updateBalance` and `listPrices` need a key with `public:billing`, which is granted only
with `public:write`. After a timeout or an unconfirmed
payment, repeat `addFunds` with the same amount and key; a new key could charge the card again.

### No saved card

The API never takes a card number. Ask for a page where a person types it, and give them the link.

```ts
const { data: link } = await client.createCardLink(); // needs public:billing
// link.url works for 30 minutes and never replaces an existing default card. getBalance() then shows the card in payment_methods.
```

## Opt-outs

```ts
await client.createOptOut({ phone: '+12025550143', brand_id: 'brand_123' });
const { data: blocked } = await client.listOptOuts({ phone: '+12025550143' });

// Senders in one group honor each other's opt-outs.
const { data: group } = await client.createOptOutGroup({ name: 'Smith committee' });
await client.updateOptOutGroup(group.id, { members: [{ kind: 'brand', id: 'brand_123' }] });
```

`deleteOptOut` removes one your team added. It never removes one made by texting STOP.

## Generate an email

```ts
const request = { kind: 'email_template', brief: 'Remind supporters that early voting starts Monday.' } as const;
const { data: email } = await client.createGeneration(request, { idempotencyKey: draftId });
```

An email can take a minute or two, and a request waits about 40 seconds. A 409 `IDEMPOTENCY_CONFLICT` means it is still being written:
wait a little and repeat the same request with the same key. The client does not do this for you.

## Email

The `/v1/email` surface is wrapped in full: sending domains, sender identities,
suppressions, templates, and campaigns. `testEmailCampaign` and `testEmailTemplate` send real,
charged email. `createGeneration` with `kind: 'email_template'` writes an email for you
(charged one email draft; pass an `idempotencyKey` of your own).
**Write methods need the email entitlement on the organization and return
`403 ENTITLEMENT_REQUIRED` without it. Reads are open.**

Email endpoints are keyset paginated: the payload is
`{ data, has_more, next_cursor }`. Page until `next_cursor` is null, and never
parse or construct a cursor.

There is no inbound email or inbox surface, and no A/B testing.

```ts
// Page through campaigns.
let cursor: string | undefined;
do {
  const page = await client.listEmailCampaigns({ limit: 100, cursor });
  for (const campaign of page.data!.data) console.log(campaign.name, campaign.status);
  cursor = page.data!.next_cursor ?? undefined;
} while (cursor);

// Check what is blocking a campaign before scheduling it.
const { data: campaign } = await client.getEmailCampaign(id);
if (campaign?.blocked?.length) {
  console.log(campaign.blocked);
} else {
  await client.scheduleEmailCampaign(id, { scheduled_at: '2026-09-05T15:00:00Z' });
}
```

### Pause and resume

`pauseEmailCampaign(id)` pauses a `scheduled`, `compiling`, or `sending` campaign
with `pause_reason: 'api'`; the platform never resumes an `api` pause by itself.
`resumeEmailCampaign(id, { resume_at })` resumes it now, or with a `resume_at`
more than a minute ahead keeps it paused and resumes it at that time (the
campaign's `resume_at` shows the plan; a later pause cancels it). Resume clears
any pause reason, but if the cause still holds the platform pauses it again.
Only `api`, `manual`, and `provider_refused` pauses wait for a person; the rest
resume on their own once the cause clears. Resume returns `409 SENDING_PAUSED`
while sending is suspended, and `409 EMAIL_CAMPAIGN_TEST_REQUIRED` when content
changed during the pause (send one with `testEmailCampaign`, then resume). When that
edit also cleared an approval it returns `409 EMAIL_CAMPAIGN_APPROVAL_REQUIRED`: call
`approveEmailCampaign`, then resume.

```ts
await client.pauseEmailCampaign(id);
await client.resumeEmailCampaign(id); // now
await client.resumeEmailCampaign(id, { resume_at: '2026-12-01T15:00:00Z' }); // planned
```

### Templates

Templates save the HTML a campaign sends. Create also returns `lint`: the save
succeeds either way, but a campaign will not schedule while `lint.errors` is
non-empty, so check it at save time rather than at send time. This endpoint
only accepts HTML content; `content.editor` is `'html'` for a template
created here, or `'document'` for one built in the dashboard's document
editor, readable over the API as rendered HTML only. Updating the `content`
of a `'document'` template returns `409 CONFLICT` with `details.reason` set
to `'TEMPLATE_IS_DOCUMENT'`.

### List imports

`importContactList` is the one list import, for phones, emails, or both. The
server fetches a CSV you host over https (50 MB cap) and returns 202. For a file you
cannot host, call `createUpload`, send the bytes to the URL it returns, and pass `upload_id`
instead of `source_url`. Name the
columns: `phone_column`, `email_column`, or both (there is no automatic email
column detection). `consent` is optional and allowed only for an `audience` list with emails; with `merge_tags`, phones map only the named columns while emails also map every remaining column.
`purpose: 'do_not_contact'` turns phones into an opt-out list and emails into
unsubscribes, and returns no `list_id`. For an audience import, poll `getContactList(id)`: `import` is the
phone side and `email.status` is the email side.

```ts
const { data: started } = await client.importContactList({
  source_url: 'https://example.com/donors.csv',
  list_name: 'August donors',
  phone_column: 'Phone',
  email_column: 'Email',
  merge_tags: { first_name: 'First Name' },
  consent: { source: 'donation_form', note: 'ActBlue donors, 2026 cycle' },
});
if (started.purpose === 'audience') console.log(started.list_id, started.channels);
```

`listContactLists` returns the lists that hold phone numbers by default; pass
`channel: 'email'` or `channel: 'all'` for the others. Each list reports its
`channels` and its `email` side (null when it has none). When `getContactList` reports `import.status` or `email.status` `failed`, that side's `error` (`{ code, message }`, null otherwise) says why; the message is safe to show an end user. `deleteContactList` removes a list's phone numbers and its emails.

API key permissions follow the HTTP method: GET needs `public:read`; POST, PATCH, and PUT need `public:write`; DELETE needs `public:write` and `public:delete`. A write-only key can create and change things but cannot read. Every `delete...` method, `removeTagContacts`, `untagContacts` and `removeEmailSuppressions` therefore need `public:delete`, which is opt-in when the key is created; other keys get a 403.

Email addresses reach a list only through `importContactList` with `email_column`
(a CSV import creates the list, with the email side). Poll `getContactList` and
read `email.status` and `email.counts`; read unsubscribes and bounces with
`listEmailSuppressions`.

## Error handling

Non-success responses throw `PoliticalCommsError` with the API's machine readable `code`, the HTTP `statusCode`, and the raw response `body`.

```ts
import { PoliticalCommsError } from '@political-comms/sdk';

try {
  await client.getProject('proj_unknown');
} catch (err) {
  if (err instanceof PoliticalCommsError) {
    console.error(err.code, err.statusCode, err.message);
  }
}
```

Network failures throw `PoliticalCommsError` with `code: 'NETWORK_ERROR'` and `statusCode: 0`.

## Retries

The client retries automatically with these rules:

- `400`, `401`, `403`, `404` are never retried.
- `429` is retried after waiting until the `X-RateLimit-Reset` timestamp.
- `500`, `502`, `503`, `504` are retried with exponential backoff and jitter: 1 second base, 60 second cap, at most 5 attempts total.
- The submits that reach a registry, a carrier or Campaign Verify (`submitBrand`, `vetBrand`, `submitCampaign`, `submitTollFreeVerification`, `submitCampaignVerifyRequest`, `verifyCampaignVerifyRequestPin`, `resendCampaignVerifyRequestPin`) are not retried on a `5xx`: the error says whether to read the resource first or to wait. The same holds for `addFunds`, `createPhoneNumber` and a `createDomain` purchase (`purchase: true` with `expected_total`). To repeat one yourself, send the same body with the same `idempotencyKey`.

Configure the retry budget with `maxRetries` (retries after the first attempt, default 4):

```ts
const client = new PoliticalCommsClient({ maxRetries: 2 });
```

Every `POST` and `PATCH` request carries an `Idempotency-Key` header (a random UUID) so retries are safe; the API returns the cached first response when a key is replayed. A key used before with a different body is a 422 `IDEMPOTENCY_MISMATCH`, and one that is not 16 to 200 printable ASCII characters a 422 `IDEMPOTENCY_KEY_INVALID`; nothing is done. `DELETE` requests send the header only when you supply a key. Supply your own key per call when you need cross-process deduplication:

```ts
await client.createProject(body, { idempotencyKey: 'send-2026-11-03-wave-1' });
```

Each call also accepts an `AbortSignal`:

```ts
await client.listProjects({}, { signal: AbortSignal.timeout(10_000) });
```

## Rate limits

The API allows 600 requests per minute per key: bursts of up to 600 at once, refilling at 10 per second, the same for every scope. The client exposes the most recent rate limit headers:

```ts
await client.listOrganizations();
console.log(client.lastRateLimit);
// { limit: 100, remaining: 97, reset: 1767225600 }  (reset is Unix seconds)
```

## License

MIT. Questions: support@politicalcomms.com
