# @political-comms/mcp

MCP (Model Context Protocol) server for the [Political Comms](https://politicalcomms.com/) REST API. Lets Claude and other MCP clients inspect organizations, projects, contact lists, analytics, and billing, and create, test, and schedule compliant political SMS and MMS sends in the US.

Runs over stdio. Requires Node 20 or later and a Political Comms API key (created in the dashboard under Admin > Settings > API and webhooks, prefixed `pc_live_`).

## Setup

### Claude Code

```bash
claude mcp add political-comms \
  --env POLITICAL_COMMS_API_KEY=pc_live_... \
  -- npx -y @political-comms/mcp
```

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "political-comms": {
      "command": "npx",
      "args": ["-y", "@political-comms/mcp"],
      "env": {
        "POLITICAL_COMMS_API_KEY": "pc_live_..."
      }
    }
  }
}
```

Set `POLITICAL_COMMS_BASE_URL` to point the server at another API host (for example a
staging API); it defaults to `https://api.politicalcomms.com/v1`.

## Tools

25 tools: one read tool per resource, one write tool where the resource can change, and two docs tools.

A read tool lists. Give it an `id` to read one record, or a `view` for anything else.

| Read tool | Views |
|------|-------------|
| `read_organizations` | `list` (doubles as a credential check), `hierarchy` (the full tree with brands). |
| `read_campaigns` | `throughput`: a 10DLC campaign's T-Mobile daily cap, use today, and AT&T per-minute rates. |
| `read_contact_lists` | `list` (`channel` is `text`, the default, `email`, or `all`), `detail` (import progress, analysis, `downloads` URLs, and the `error` of a failed import side), `download` (CSV text, `type` original or analyzed, truncated at 100,000 characters). |
| `read_tags` | Lists the contact tags of one organization: manual tags with a member count, activity tags (`donated`, `clicked`, `responded`, `sent`, optionally within N days), and each tag's `live_triggers`. |
| `read_projects` | `list`, `detail`, `stats`, `survey_results` (409 `NOT_A_SURVEY` for other projects), `throughput` (carrier-limit estimate), `recipients` (filter by status, phone prefix, or tag; paginated), `report` (reply reactions and issues, and A/B test figures), `send_check` (advisory warnings and a send-time hint; never blocks a send). |
| `read_message_stats` | Aggregate message stats for a date range. |
| `read_conversations` | `list` (threads with at least one inbound message), `detail`, `messages`. |
| `read_email_campaigns` | `list`, `detail` (with `blocked`: why it will not schedule), `stats` (report tiles and per-link clicks). |
| `read_email_templates` | `list`, `detail` (with the full HTML body). |
| `read_email_domains` | `list`, `detail` (with the DNS records to publish). |
| `read_email_senders` | Lists sender identities (From addresses). |
| `read_email_suppressions` | Lists suppressed addresses at org, identity, or list scope. |
| `read_billing` | `usage`: billing usage for a date range. |
| `read_webhook_endpoints` | `list`, `detail`: endpoints with delivery health. The signing secret is never returned. |
| `read_drafts` | `list` (AI replies, filtered by status, project, or conversation), `detail` (with the record of an approved reply). |

A write tool takes a required `action`, that action's own fields, and `confirm: true`. Without `confirm: true` nothing runs, and the answer says what the action does and whether it charges. For `write_projects` `schedule` the answer also quotes the project's cost estimate when the API has one.

| Write tool | Action | What it does | Charges |
|------|------|-------------|------|
| `write_contact_lists` | `import` | Import a CSV as a new list of phones, emails, or both, or as a do-not-contact list. An audience import can tag its contacts (`tag_ids`, `tag_names`, `tags_column`); `fire_triggers` (default false) enters newly tagged contacts into those tags' live triggers. | Only for messages that live triggers send |
| `write_tags` | `create` | Create a manual tag by `name`, or an activity tag by `activity_event` and optional `within_days`. | No |
| | `update` | Rename a manual tag. | No |
| | `add_contacts` | Put a manual tag, named by `name` or by `id`, on `identifiers` (phone numbers or email addresses) or on everyone on a `contact_list_id`. A list is tagged in the background: the result is `queued: true` and a `job_id` with no counts, and the outcome shows as the tag's `member_count`. `fire_triggers` (default true for `identifiers`, false for a list) says whether newly tagged contacts enter the tag's live triggers, which messages them. | Only for messages that live triggers send |
| `write_projects` | `create` | Create a draft broadcast (with `variants` for an A/B test, `ai_responses_enabled` for AI replies), survey (`type: survey`), or triggered project (`type: triggered`). Public link shorteners and numeric IP address links are refused (also in replies and drafts). Recipients are `contact_list_ids` plus contacts carrying ANY `tag_ids` tag; `require_tag_ids` keeps only contacts carrying ALL of its tags; `suppression_tag_ids` leaves tagged contacts out. `skip_days` lists days the project does not send on. | No |
| | `copy` | Copy a project into a new draft (drops lists, schedule, and stats). | No |
| | `test` | Send real test messages to explicit phone numbers. Numbers ending 555-0100 to 555-0199 are [test phone numbers](https://docs.politicalcomms.com/api-reference/testing) that never reach a phone. Opted-out numbers are skipped without charge and listed in `opted_out`; `409 CONTACT_OPTED_OUT` means every number has opted out. | Yes |
| | `schedule` | Commit a bulk send at a date and time, or resume a paused one. | Yes |
| | `unschedule` | Remove the schedule. | No |
| | `pause` | Pause a running or scheduled send. | No |
| | `start` | Start or resume a triggered project; a tag trigger's first start takes `audience` (`current_and_new` or `new_only`). | Yes |
| | `end` | End a triggered project. Final: recipients still waiting are not sent. | No |
| | `add_recipient` | Add one recipient to an active triggered project; sends a real text. | Yes |
| | `create_hook` | Mint the inbound hook URL (Zapier, Make, n8n) for a triggered project; replaces any previous URL. | No |
| `write_media` | `create_contact_card` | Build a contact card (.vcf) from `phones` and a name or `organization`. Put the result's `media_id` in `media_ids` when sending. | No |
| | `create_calendar_invite` | Build a calendar invite (.ics) from `title`, `starts_at` and `ends_at` (ISO 8601 with an offset or `Z`). | No |
| `write_conversations` | `reply` | Send a real reply (text, one `media_ids` entry for MMS, or both) inside an existing conversation. | Yes |
| `write_drafts` | `submit` | Store a reply you wrote as a conversation's pending draft. Sends nothing. | No |
| | `approve` | Approve a pending draft and send it as a real text. Needs the `updated_at` read with the draft; `409 DRAFT_CHANGED` means it was rewritten since. | Yes |
| | `reject` | Dismiss a pending draft. | No |
| `write_generations` | `broadcast` | Write broadcast texts toward a goal. Nothing is stored or sent. | Yes, one AI reply |
| | `report_summary` | Write a summary of a sent project. | No |
| `write_email_campaigns` | `schedule` | Send at `scheduled_at`, or now without it; also starts a triggered campaign. | Yes |
| | `unschedule` | Return a scheduled campaign to a draft state. | No |
| | `pause` | Pause a scheduled, compiling, or sending campaign (`pause_reason: api`); the platform never resumes it. | No |
| | `resume` | Resume a paused campaign now, or at `resume_at`. | Yes |
| | `end` | End a triggered campaign. Final. | No |
| | `add_recipient` | Add one recipient to a triggered campaign; sends a real email. | Yes |
| | `create_hook` | Mint the inbound hook URL for a triggered campaign; replaces any previous URL. | No |

### Migrating from 0.29.0

0.30.0 replaces the 56 tools of 0.29.0 and removes their names; there are no aliases. Update
any prompt, allow list, or saved instruction that names one. `search_docs` and `get_doc` are
unchanged.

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

### Tagging

Tagging by name is the simplest path: no tag has to exist first.

```json
{ "name": "write_tags", "arguments": { "action": "add_contacts", "confirm": true, "name": "Volunteers", "identifiers": ["(202) 555-0101", "ada@example.org"] } }
```

The result carries the `tag` (its `id` goes in a project's `tag_ids`) and `created`.
The tool description tells an agent to pass a name exactly as `read_tags` returned it,
so a variant spelling does not create a near-duplicate tag, and to report `created: true`.

The server deliberately exposes no delete operations, so deleting a tag and untagging
contacts (both need the `public:delete` permission) stay in the SDK, the CLI, and the dashboard.

### Trigger on a tag

A triggered project or campaign with `trigger: { source: "tag", tag: { tag_ids: [...] } }`
messages each contact newly tagged with one of those tags, at most once per person. Its
first start asks who: `current_and_new` (everyone carrying the tag now too) or `new_only`.

```json
{ "name": "write_projects", "arguments": { "action": "start", "confirm": true, "id": "proj_123", "audience": "new_only" } }
```

From then on, tagging a contact into that tag MESSAGES them. The `write_tags` and
`write_contact_lists` descriptions tell an agent to read `live_triggers` from `read_tags`
first, and to get the user's explicit yes before sending `fire_triggers: true` for a list
or an import; that yes is the `confirm: true`.

### Surveys

A survey sends `questions` in place of a message: sequence 1 is the `intro`, a
`multiple_choice` question takes 2-9 numbered `response_options`, an `open_ended` one takes
none, and an `outro` closes it. Only recipients who reply move on. A survey needs
`campaign_id`, takes lists and tags like a broadcast, and never takes `follow_ups`; the tool
refuses a body that mixes a survey's fields with a message's before calling the API.

```json
{
  "name": "write_projects",
  "arguments": {
    "action": "create",
    "confirm": true,
    "type": "survey",
    "organization_id": "org_123",
    "campaign_id": "camp_123",
    "name": "Primary intent",
    "phone_number_ids": ["pn_123"],
    "contact_list_ids": ["cl_123"],
    "questions": [
      { "sequence": 1, "question_type": "intro", "question_text": "Hi {first_name|there}, one quick question?" },
      {
        "sequence": 2,
        "question_type": "multiple_choice",
        "question_text": "Will you vote in the primary? Reply 1 Yes, 2 No.",
        "response_options": [{ "value": 1, "label": "Yes" }, { "value": 2, "label": "No" }]
      },
      { "sequence": 3, "question_type": "outro", "question_text": "Thanks!" }
    ]
  }
}
```

### Tracked links

`write_projects` `create` takes up to three tracked links per message as `link_tracking_links`; entry
order is tag order (`{tracking_url}`, `{tracking_url_2}`, `{tracking_url_3}`), and each link has its
own destination and up to ten `param_fields`.

```json
{
  "name": "write_projects",
  "arguments": {
    "action": "create",
    "confirm": true, "organization_id": "org_1", "name": "Early vote", "protocol": "sms",
    "phone_number_ids": ["pn_1"], "brand_id": "brand_1", "campaign_id": "camp_1",
    "contact_list_ids": ["cl_1"], "message_text": "Vote: {tracking_url} Volunteer: {tracking_url_2}",
    "link_tracking_enabled": true, "link_tracking_domain_id": "td_1",
    "link_tracking_links": [
      { "destination_url": "https://example.org/vote", "param_fields": ["phone"] },
      { "destination_url": "https://example.org/volunteer" }
    ]
  }
}
```

### Follow-ups

`write_projects` `create` takes up to 9 follow-up texts after the first message. A person stops
getting them on a reply (`stop_on_reply`), a tracked-link click (`stop_on_click`), or an
opt-out; each follow-up is charged when it sends. Day waits send at `sequence_send_time`
in `scheduled_timezone`.

```json
{
  "name": "write_projects",
  "arguments": {
    "action": "create",
    "confirm": true, "organization_id": "org_1", "name": "Early vote", "protocol": "sms",
    "phone_number_ids": ["pn_1"], "brand_id": "brand_1", "campaign_id": "camp_1",
    "contact_list_ids": ["cl_1"], "message_text": "Early voting starts Monday.",
    "follow_ups": {
      "steps": [{ "message_text": "Find your polling place: https://example.org/vote", "wait": { "unit": "days", "amount": 2 } }],
      "stop_on_reply": true, "stop_on_click": true
    },
    "scheduled_timezone": "America/Chicago", "sequence_send_time": "09:00"
  }
}
```

### Email tools

`write_email_campaigns` needs the email entitlement on the organization and returns
`403 ENTITLEMENT_REQUIRED` without it; reads are open. Paid and human-driven email workflows (AI
email drafting, result exports) are dashboard features rather than tools: they cost
money or need a human watching a send. Pausing and resuming a live send are tools
(`write_email_campaigns` `pause` and `resume`); a resume that returns
`EMAIL_CAMPAIGN_TEST_REQUIRED` needs a test send from the dashboard first. There is no inbound email or inbox
surface.

### Docs tools

`search_docs` (`query`) and `get_doc` (`slug`) read the public documentation and need no API
key. `search_docs` returns up to 5 pages with a slug and a snippet from `llms-full.txt`;
`get_doc` returns one page as markdown from `https://docs.politicalcomms.com/<slug>.md`. Both
always read `https://docs.politicalcomms.com`, whatever `POLITICAL_COMMS_BASE_URL` is set to.

## Errors

API errors are returned as tool errors with the machine readable code and a recovery hint. Rate limited requests (600 requests/minute per key) mention the `X-RateLimit-Reset` wait; authentication failures explain that a human must create a key in the dashboard.

Full API reference: [docs.politicalcomms.com](https://docs.politicalcomms.com/api-reference/introduction). OpenAPI spec: [politicalcomms.com/openapi.json](https://politicalcomms.com/openapi.json).

## License

MIT. Questions: support@politicalcomms.com
