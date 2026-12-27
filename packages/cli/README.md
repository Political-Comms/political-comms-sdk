# @political-comms/cli

Command line interface for the [Political Comms](https://politicalcomms.com/) REST API.

## Usage

No install required:

```bash
export POLITICAL_COMMS_API_KEY=pc_live_...
npx @political-comms/cli auth check
```

Or install globally:

```bash
npm install -g @political-comms/cli
political-comms auth check
```

## Commands

```
auth check                       Verify the API key by listing organizations
orgs list                        List organizations visible to the key
hierarchy                        Show the organization hierarchy
projects list                    List projects
projects get <id>                Show one project
projects stats <id>              Show delivery and engagement stats
projects survey-results <id>     Show survey results (survey projects only)
projects report <id>             Reply insights and A/B test figures
                                 (--sections insights,variants)
projects recipients <id>         List who a project sent to (--status, --search, --tag-id)
projects send-check <id>         Advisory warnings and send-time hint (--send-at, --timezone)
projects create                  Create a project (--contact-list-id and/or
                                 --tag-id; --require-tag-id,
                                 --suppression-tag-id; --skip-days
                                 christmas_day,black_friday; follow-ups with
                                 --follow-up, --stop-on-reply, --stop-on-click,
                                 --send-time, --timezone; a survey with
                                 --type survey --questions-file; an A/B test
                                 with --variant, repeatable; AI replies with
                                 --ai-responses, --ai-auto-send,
                                 --ai-reply-limit, --ai-disclosure, --goal,
                                 --context)
projects test <id>               Send a test message (--phone, repeatable)
projects schedule <id>           Schedule a send (--send-at, --timezone)
projects unschedule <id>         Remove a schedule
projects pause <id>              Pause a running or scheduled send ([--reason])
projects start <id>              Start or resume a triggered project
                                 (--audience current_and_new|new_only, required
                                 for a tag trigger's first start)
projects end <id>                End a triggered project (final)
projects copy <id>               Copy a project (drops lists, schedule, stats)
contact-lists list               List contact lists (--channel text|email|all;
                                 default text)
contact-lists get <id>           Show one contact list (and why its import
                                 failed, when it did)
contact-lists download <id>      Print a contact list CSV (--type original|analyzed)
contact-lists delete <id>        Delete an unused contact list (phones and emails)
tags list                        List tags and the live triggers listening
                                 for each ([--organization-id])
tags create                      Create a manual tag (--name) or an activity
                                 tag (--activity donated|clicked|responded|sent,
                                 [--within-days 1-365])
tags rename <id>                 Rename a manual tag (--name)
tags delete <id>                 Delete a tag (refused while a live send uses it)
tags add <id> | --name <name>    Tag contacts: --identifier <phone|email>,
                                 repeatable, or one --contact-list-id (runs
                                 in the background: prints the job id, and
                                 the tag's member count updates when it
                                 finishes). --name creates the tag when none
                                 has that name (ignoring case) and says so;
                                 with [--organization-id]. --fire-triggers or
                                 --no-fire-triggers (default: on for
                                 --identifier, off for --contact-list-id)
tags remove <id> | --name <name> Untag contacts (same source flags as tags
                                 add; --name never creates a tag)
conversations list               List conversations with an inbound message
                                  (--project, --since, --include-test)
conversations get <id>           Show one conversation
conversations messages <id>      List messages in a conversation
conversations reply <id>         Send a real reply (--text and/or --media-id, one required)
drafts list                      AI replies, newest first (--status, --project,
                                 --conversation, --limit, --cursor)
drafts get <id>                  Show one draft and its record
drafts submit                    Submit a reply your own AI wrote (--conversation,
                                 --text); nothing is sent until approved
drafts approve <id>              Approve and SEND a real, charged text
                                 (--updated-at <the value you read with the
                                 draft>; [--text] replaces the wording)
drafts reject <id>               Dismiss a draft
generate broadcast               Write broadcast texts (--goal, --protocol);
                                 charged one AI reply, nothing is sent
generate report-summary          Summarize a sent project (--project); free
media list                       List media files
media get <id>                   Show one media file
media delete <id>                Delete an unused media file
media create-contact-card        Build a contact card (--phone "+15551234567:cell|work|home", repeatable, 1 to 3;
                                 --first-name, --last-name, --organization, --title, --email, --url, --photo-media-id)
media create-calendar-invite     Build a calendar invite (--title, --starts-at, --ends-at with an offset or Z;
                                 --location, --url, --description)
stats messages                   Message stats (--from, --to; default last 30 days)
usage                            Billing usage (--from, --to; default last 30 days)
webhooks endpoints list          List webhook endpoints (--limit, --cursor)
webhooks endpoints get <id>      Show one webhook endpoint
email domains list               List email sending domains
email senders list               List email sender identities
email suppressions list          List email suppressions (--scope)
email campaigns list             List email campaigns (--status)
email campaigns get <id>         Show one email campaign, including blockers
email campaigns stats <id>       Show email campaign report tiles
email templates list             List email templates (--search)
email templates get <id>         Show one email template (HTML only with --json)
```

The `email` commands are read-only by design.
The rest of the write side of the email API (importing a CSV, scheduling campaigns,
saving templates) is multi-step and belongs in a script against the SDK rather
than in flag-per-field shell invocations. Paid and human-driven workflows
(AI email drafting, result exports) run in the dashboard.

Message text with a public link shortener (such as bit.ly) or a link to a numeric
IP address is refused with a 400. Your own tracking links and other links are not
affected.

Template HTML is printed only with `--json`. Without it the commands report the
body size, so a multi-megabyte email never floods the terminal.

### Examples

```bash
# Verify credentials
npx @political-comms/cli auth check

# Create a project
npx @political-comms/cli projects create \
  --name "GOTV reminder" \
  --organization-id org_123 \
  --brand-id brand_123 \
  --campaign-id camp_123 \
  --protocol sms \
  --phone-number-id pn_123 \
  --contact-list-id cl_123 \
  --body "Polls are open until 8pm."

# Tag volunteers by name (the tag is created if it does not exist yet; the output
# says "Created tag" or "Used existing tag" and prints its id), then text everyone
# on the list or carrying the tag, minus staff. A tagged phone is only sent to
# when it is on a live list this sender can use.
npx @political-comms/cli tags add --name Volunteers --identifier "(202) 555-0101" --identifier ada@example.org
# Tagging a whole list is queued: the output gives the job id, and the tag's member
# count in `tags list` updates when it finishes.
npx @political-comms/cli tags add --name Volunteers --contact-list-id cl_123
npx @political-comms/cli projects create \
  --name "Volunteer call" \
  --organization-id org_123 \
  --brand-id brand_123 \
  --campaign-id camp_123 \
  --protocol sms \
  --phone-number-id pn_123 \
  --contact-list-id cl_123 \
  --tag-id tag_123 \
  --suppression-tag-id tag_staff \
  --skip-days christmas_eve,christmas_day,black_friday \
  --body "Shifts open Saturday."

# Trigger on a tag: once a tag has a live trigger (`tags list` shows it under
# LIVE TRIGGERS), tagging contacts into it MESSAGES them. Tag a list without
# entering anyone into the trigger:
npx @political-comms/cli tags add --name Volunteers --contact-list-id cl_123 --no-fire-triggers
# Start a tag-triggered project for people tagged from now on only (create it
# with the SDK or API: `trigger: { source: "tag", tag: { tag_ids: [...] } }`)
npx @political-comms/cli projects start proj_123 --audience new_only

# Follow-ups: up to 9 texts after the first message, each charged when it sends.
# <N>d waits days and sends at --send-time in --timezone; <N>h waits hours.
# A person stops getting them on a reply (--stop-on-reply), a tracked-link click
# (--stop-on-click), or an opt-out; give at least one of the two flags. Locked once
# the project starts. Text only: follow-up media goes through the SDK or API.
npx @political-comms/cli projects create \
  --name "Early vote" \
  --organization-id org_123 \
  --brand-id brand_123 \
  --campaign-id camp_123 \
  --protocol sms \
  --phone-number-id pn_123 \
  --contact-list-id cl_123 \
  --body "Early voting starts Monday." \
  --follow-up "2d=Find your polling place: https://example.org/vote" \
  --follow-up "6h=Polls close at 7 tonight." \
  --stop-on-reply --stop-on-click \
  --send-time 09:00 --timezone America/Chicago

# Create a survey from a questions file (format below). A survey needs
# --campaign-id and takes no --protocol, --body, --media-id, --brand-id, or
# follow-up flags.
npx @political-comms/cli projects create \
  --type survey \
  --name "Primary intent" \
  --organization-id org_123 \
  --campaign-id camp_123 \
  --phone-number-id pn_123 \
  --contact-list-id cl_123 \
  --questions-file survey.json

# Send a test to yourself
npx @political-comms/cli projects test proj_123 --phone +15555550100

# Schedule the send
npx @political-comms/cli projects schedule proj_123 \
  --send-at 2026-11-03T09:00:00 --timezone America/New_York

# Same, but skip the reduced rate past the brand's daily T-Mobile carrier limit
# and send T-Mobile recipients at full speed (a carrier rejection still pauses
# the project, and rejected messages are still billed)
npx @political-comms/cli projects schedule proj_123 \
  --send-at 2026-11-03T09:00:00 --timezone America/New_York --daily-cap-bypass

# A test skips opted-out numbers without charge and lists them
# Rehearse a failure without texting a real phone: a test phone number
# (555-0100 through 555-0199 in any area code) never reaches a carrier
npx @political-comms/cli projects test proj_123 --phone +12025550101

# Message stats for June
npx @political-comms/cli stats messages --from 2026-06-01 --to 2026-06-30 --json

# Recover inbound messages missed while a webhook endpoint was down
npx @political-comms/cli conversations list --since 2026-09-01T00:00:00Z

# Reply to a conversation (sends a real SMS, or an MMS with --media-id)
npx @political-comms/cli conversations reply conv_123 --text "Thanks for reaching out!"
npx @political-comms/cli conversations reply conv_123 --media-id <media id> --text "Here is the flyer"
```

### Survey questions file

`--questions-file` is a JSON array: the API's `questions` field as is, 2-32 questions.
Each question has `sequence` (1..N with no gaps), `question_type` (`intro`, which must be
sequence 1; `multiple_choice`, with 2-9 `response_options`; `open_ended`, with none; or
`outro`, which expects no reply), and `question_text` (merge tags work; options are never
appended, so write them into the text). Optional: `message_type` (`sms`, the default, or
`mms` with `media_ids`), `no_match_sequence`, and `is_required`. An option is `value` (the
digit 1-9 a recipient texts), `label`, and an optional `next_sequence`. Both branches must
point to a later question. The CLI checks the file's shape and names the bad entry; the API
checks the flow.

```json
[
  { "sequence": 1, "question_type": "intro", "question_text": "Hi {first_name|there}, 2 quick questions? Reply STOP to opt out." },
  {
    "sequence": 2,
    "question_type": "multiple_choice",
    "question_text": "Will you vote in the primary? Reply 1 Yes, 2 No.",
    "response_options": [
      { "value": 1, "label": "Yes", "next_sequence": 4 },
      { "value": 2, "label": "No" }
    ],
    "no_match_sequence": 3
  },
  { "sequence": 3, "question_type": "open_ended", "question_text": "What issue matters most to you?" },
  { "sequence": 4, "question_type": "outro", "question_text": "Thanks for your time!" }
]
```

## Global options

| Flag | Description |
|------|-------------|
| `--api-key <key>` | API key. Defaults to the `POLITICAL_COMMS_API_KEY` environment variable. |
| `--json` | Print the raw JSON response instead of formatted text. |
| `-h, --help` | Show help. |

## Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | API error (the code and message are printed, with a link to the error reference) |
| 2 | Usage error (help is printed) |

Error codes are documented at [politicalcomms.com/errors.md](https://politicalcomms.com/errors.md). Full API reference: [docs.politicalcomms.com](https://docs.politicalcomms.com/api-reference/introduction).

## License

MIT. Questions: support@politicalcomms.com
