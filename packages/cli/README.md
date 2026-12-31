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

### No account yet

Neither command needs an API key. The person at `--email` must open the link we send them.

```bash
political-comms signup start --email dana@example.org --organization-name "Example Committee" \
  --first-name Dana --last-name Reyes --yes
# "signup start" prints a code: give it to that person, who types it on the page the email opens
# Lost the answer or the email? Run "signup start" again with --secret <secret> or from the same address.
political-comms signup status <id> --secret <secret>   # the first "ready" answer prints the key, once, within 7 days
```

```
auth check                       Verify the API key by listing organizations
orgs list                        List organizations visible to the key
hierarchy                        Show the organization hierarchy
projects list                    List projects
projects get <id>                Show one project
projects stats <id>              Show delivery and engagement stats
projects survey-results <id>     Show survey results (survey projects only)
projects report <id>             Reply insights and A/B test figures
                                 (--sections insights,variants,links,timeline,
                                 errors; default insights,variants)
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
projects test <id>               Send a real, charged test message (--phone,
                                 repeatable; --yes)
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
contact-lists delete <id>        Delete an unused contact list (phones and
                                 emails; --yes)
tags list                        List tags and the live triggers listening
                                 for each ([--organization-id])
tags create                      Create a manual tag (--name) or an activity
                                 tag (--activity donated|clicked|responded|sent,
                                 [--within-days 1-365])
tags rename <id>                 Rename a manual tag (--name)
tags delete <id>                 Delete a tag (refused while a live send uses
                                 it; --yes)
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
                                 (--project, --organization-id, --since,
                                 --include-test)
conversations get <id>           Show one conversation
conversations messages <id>      List messages in a conversation
conversations reply <id>         Send a real, charged reply (--text and/or
                                 --media-id, one required; --yes). --check-only
                                 checks the wording and sends nothing
drafts list                      AI replies, newest first (--status, --project,
                                 --conversation, --limit, --cursor)
drafts get <id>                  Show one draft and its record
drafts submit                    Submit a reply your own AI wrote (--conversation,
                                 --text); nothing is sent until approved
drafts approve <id>              Approve and SEND a real, charged text
                                 (--updated-at <the value you read with the
                                 draft>; [--text] replaces the wording; --yes)
drafts reject <id>               Dismiss a draft
generate broadcast               Write broadcast texts (--goal, --protocol);
                                 charged one AI reply, nothing is sent
generate report-summary          Summarize a sent project (--project); free
generate email-template          Write or revise an email, charged one email draft
                                 (--brief, --json; [--source-html-file <path>,
                                 --primary-color, --secondary-color, --accent-color,
                                 --organization-id, --idempotency-key])
media list                       List media files
media get <id>                   Show one media file
media delete <id>                Delete an unused media file (--yes)
media create-contact-card        Build a contact card (--phone "+15551234567:cell|work|home", repeatable, 1 to 3;
                                 --first-name, --last-name, --organization, --title, --email, --url, --photo-media-id)
media create-calendar-invite     Build a calendar invite (--title, --starts-at, --ends-at with an offset or Z;
                                 --location, --url, --description)
stats messages                   Message stats (--from, --to; default last 30 days)
usage                            Billing usage (--from, --to; default last 30 days)
webhooks endpoints list          List webhook endpoints (--limit, --cursor)
webhooks endpoints get <id>      Show one webhook endpoint (--deliveries
                                 all|failed adds its recent deliveries)
email domains list               List email sending domains
email senders list               List email sender identities
email suppressions list          List email suppressions (--scope)
email campaigns list             List email campaigns (--status)
email campaigns get <id>         Show one email campaign, including blockers
email campaigns stats <id>       Show email campaign report tiles
email templates list             List email templates (--search)
email templates get <id>         Show one email template (HTML only with --json)
orgs get <id>                    Show one organization
orgs create                      Create a sub-organization (--data-file)
orgs update <id>                 Change contact details or branding
                                 (--data-file)
brands list                      List brands (--organization-id, --limit,
                                 --cursor)
brands get <id>                  Show one brand
brands create                    Save a brand draft (--data-file); nothing is
                                 sent or charged until brands submit
brands update <id>               Edit a brand (--data-file); a registered
                                 brand is updated at the registry too, free
brands delete <id>               Delete a brand (--yes)
brands submit <id>               Register a brand: CHARGES the fee (--yes)
brands vet <id>                  Vet a brand: can CHARGE (--type external, or
                                 --type existing --token <token>; --yes)
campaigns list                   List 10DLC campaigns (--organization-id,
                                 --brand-id, --limit, --cursor)
campaigns get <id>               Show one campaign
campaigns create                 Save a campaign draft (--data-file)
campaigns update <id>            Edit a campaign (--data-file)
campaigns delete <id>            Delete a campaign (--yes)
campaigns submit <id>            Register a campaign: CHARGES the fee
                                 ([--appeal-reason], --yes)
campaigns deactivate <id>        Deactivate a campaign (--yes)
tracking-domains list            List link domains (--organization-id,
                                 --limit, --cursor)
phone-numbers list               List sending numbers (--organization-id,
                                 --brand-id, --campaign-id, --channel,
                                 --owner-type, --limit, --cursor)
toll-free-verifications list     List toll-free verifications
                                 (--organization-id, --status, --limit,
                                 --cursor)
toll-free-verifications get <id> Show one toll-free verification
toll-free-verifications create   Save a verification draft (--data-file)
toll-free-verifications update <id>
                                 Edit a verification (--data-file)
toll-free-verifications delete <id>
                                 Delete a verification (--yes)
toll-free-verifications submit <id>
                                 Send a verification for carrier review; free
                                 (--yes)
campaign-verify list             List Campaign Verify requests (--status,
                                 --organization-id, --limit, --cursor)
campaign-verify get <id>         Show one request (a verified one includes its
                                 token)
campaign-verify create           Save a draft, or import a token
                                 (--data-file); free
campaign-verify update <id>      Edit a draft (--data-file)
campaign-verify delete <id>      Delete a request (--yes)
campaign-verify submit <id>      Send a request for review: CHARGES the fee
                                 (--yes)
campaign-verify renew <id>       Open a free draft for the next election cycle
campaign-verify verify-pin <id>  Finish verification with the PIN the
                                 committee received (--pin)
campaign-verify resend-pin <id>  Send the committee its PIN again (--yes)
webhooks endpoints create        Create an endpoint (--data-file); prints its
                                 signing secret, shown only once
webhooks endpoints update <id>   Change an endpoint (--data-file)
webhooks endpoints delete <id>   Delete an endpoint (--yes)
webhooks endpoints rotate-secret <id>
                                 Make a new signing secret; the old one stops
                                 at once (--yes)
webhooks endpoints test <id>     Send a sample event; no text is sent (--yes)
projects estimate                What a broadcast would reach and cost
                                 (--data-file); nothing is saved or sent
projects approve <id>            Approve a project awaiting approval; it does
                                 not send or schedule
projects reject <id>             Send a project awaiting approval back to
                                 testing ([--reason])
projects delete <id>             Delete a project; messages still waiting are
                                 not sent (--yes)
conversations update <id>        Tag, mark read, close or reopen (--add-tag,
                                 --remove-tag, repeatable; --mark-read;
                                 --status active|inactive)
contact-lists members <id>       List the contacts on a list (--channel
                                 text|email, --limit, --cursor)
uploads create                   Get a one-time URL to upload a contact file
                                 (--data-file)
people list                      Find people (--phone, --email,
                                 --organization-id, --limit, --cursor)
people timeline <id>             Messages sent to and from one person
                                 (--limit, --cursor)
segments list                    List segments (--channel, --organization-id,
                                 --limit, --cursor)
segments get <id>                Show one segment
segments preview                 Count who the rules match (--data-file);
                                 nothing is saved
segments create                  Create a segment (--data-file)
segments update <id>             Change a segment (--data-file)
segments delete <id>             Delete a segment (--yes)
text-templates list              List text templates (--type, --search,
                                 --organization-id, --limit, --cursor)
text-templates get <id>          Show one text template
text-templates create            Create a text template (--data-file)
text-templates update <id>       Change a text template (--data-file)
text-templates delete <id>       Delete a text template (--yes)
email domains get <id>           Show one sending domain and its DNS records
email domains create             Add a sending domain (--data-file)
email domains verify <id>        Check the published DNS records
email domains delete <id>        Delete a sending domain (--yes)
email senders get <id>           Show one sender identity
email senders create             Create a sender identity, as a draft
                                 (--data-file)
email senders update <id>        Change, activate or pause a sender
                                 (--data-file)
email senders delete <id>        Delete a sender identity (--yes)
email campaigns update <id>      Edit a campaign (--data-file); can return a
                                 scheduled one to draft
email campaigns delete <id>      Delete an email campaign (--yes)
email campaigns copy <id>        Copy a campaign to a new draft (drops lists
                                 and schedule)
email campaigns approve <id>     Approve a campaign awaiting approval; it does
                                 not send or schedule
email campaigns test <id>        SEND a charged test email (--recipient,
                                 repeatable, 1 to 5; --yes)
email campaigns recipients <id>  List a campaign's recipients (--status,
                                 --limit, --cursor)
email campaigns report <id>      Show the campaign report (--sections)
email templates update <id>      Change a template (--data-file)
email templates delete <id>      Delete an email template (--yes)
email templates test <id>        SEND a charged test of a template
                                 (--recipient, repeatable; --sender-id; --yes)
prices list                      List your prices (--organization-id, --limit,
                                 --cursor; needs the billing permission)
exports list                     List CSV exports (--type, --organization-id,
                                 --limit, --cursor)
exports get <id>                 Show one export and, once completed, its
                                 download link
exports create                   Ask for a CSV export (--data-file); free
phone-numbers available          Search numbers for sale (--type local|toll_free,
                                 --area-code, --state, --city, --contains, --limit)
phone-numbers create             Buy numbers: CHARGES (--data-file, --yes,
                                 [--idempotency-key])
phone-numbers get <id>           Show one number and its shares
phone-numbers update <id>        Change a number (--data-file); reactivating a
                                 parked one CHARGES and needs --yes. A short
                                 code also takes optout_reply_prefix, _suffix,
                                 optout_keywords and the optin_ three
phone-numbers delete <id>        Release a number for good (--yes)
domains list                     List domains (--purpose link|app|registration,
                                 --organization-id, --limit, --cursor)
domains get <id>                 Show one domain or purchase and its DNS records
domains create                   Add or buy a domain (--data-file), see below
domains verify <id>              Check the DNS records now; restarting a failed
                                 domain can charge a returned setup fee again
domains delete <id>              Remove a domain ([--replacement-id], --yes)
balance get                      Show the balance and auto-recharge
balance update                   Change auto-recharge (--data-file, --yes)
balance add-funds                CHARGE the saved card (--amount,
                                 --idempotency-key, --yes)
ledger list                      List ledger entries (--type, --from, --to,
                                 --organization-id, --limit, --cursor)
invoices list                    List monthly invoices (--organization-id,
                                 --limit, --cursor)
opt-outs list                    List opt-outs (--phone, --brand-id,
                                 --toll-free-verification-id, --phone-number-id,
                                 --organization-id, --limit, --cursor)
opt-outs create                  Record an opt-out (--data-file)
opt-outs delete <id>             Remove an opt-out (--yes)
opt-out-groups list              List groups of senders that share opt-outs
opt-out-groups create            Create a group (--data-file)
opt-out-groups update <id>       Rename a group or replace its senders (--data-file)
opt-out-groups delete <id>       Delete a group (--yes)
```

Whole lists (orgs, projects, contact-lists, tags, media, brands, campaigns,
tracking-domains, phone-numbers, toll-free-verifications) return everything, or
one page when `--limit` (1-100) or `--cursor` is given. A page ends with
`More: --cursor <value>` when there is another.

Commands marked `--yes` spend money, send something, or delete. Without the flag
they exit 2 and send no request.

### Adding funds and buying a domain

Both require `--idempotency-key <key>`, a value you choose; the CLI never makes one
for you. A key is 16 to 200 printable characters. After a timeout or an unconfirmed answer, run the same command again with
the same key, unchanged, so you are not charged twice.

```bash
political-comms balance add-funds --amount 50 --idempotency-key topup-2026-10-01 --yes

# "purchase": true without "expected_total" is a price check: it buys nothing
echo '{"domain":"example.org","purchase":true,"uses":{"email":true}}' > domain.json
political-comms domains create --data-file domain.json

# Add the quoted total to the file to buy
echo '{"domain":"example.org","purchase":true,"uses":{"email":true},"expected_total":"12.00"}' > domain.json
political-comms domains create --data-file domain.json --idempotency-key buy-example-org-2026 --yes
```

Adding a domain you already own (`"purpose": "link"` or `"app"`) charges the setup
fee and needs `--yes`.

### Another API host

To use another API host, such as a white-label one, pass `--base-url <url>` or set
`POLITICAL_COMMS_BASE_URL`. The flag wins; the default is
`https://api.politicalcomms.com/v1`. Your API key is sent to that address, so use
only a host you trust.

A command that takes `--data-file <path>` reads the request body from that file,
a JSON object with the fields the
[API reference](https://docs.politicalcomms.com/api-reference/introduction)
describes for the operation.

The `email` lists also take `--organization-id`, as does `webhooks endpoints list`;
`conversations list` takes `--reply-reaction`, `--reply-issue` and `--reply-leaning`.

Creating and scheduling an email campaign, creating an email template, importing a
contact file and changing suppressions are multi-step and belong in a script
against the SDK.

Message text with a public link shortener (such as bit.ly) or a link to a numeric
IP address is refused with a 400. Your own tracking links and other links are not
affected.

Template HTML is printed only with `--json`. Without it the commands report the
body size, so a multi-megabyte email never floods the terminal.

### Examples

```bash
# Verify credentials
npx @political-comms/cli auth check

# Register a brand: save a free draft, then submit it, which charges the fee
echo '{"company_name":"River City Committee"}' > brand.json
npx @political-comms/cli brands create --data-file brand.json
npx @political-comms/cli brands submit <brand id> --yes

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
npx @political-comms/cli projects test proj_123 --phone +15555550100 --yes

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
npx @political-comms/cli projects test proj_123 --phone +12025550101 --yes

# Message stats for June
npx @political-comms/cli stats messages --from 2026-06-01 --to 2026-06-30 --json

# Recover inbound messages missed while a webhook endpoint was down
npx @political-comms/cli conversations list --since 2026-09-01T00:00:00Z

# Reply to a conversation (sends a real SMS, or an MMS with --media-id)
npx @political-comms/cli conversations reply conv_123 --text "Thanks for reaching out!" --yes
npx @political-comms/cli conversations reply conv_123 --media-id <media id> --text "Here is the flyer" --yes

# Check a reply first: sends nothing and is free
npx @political-comms/cli conversations reply conv_123 --text "Thanks for reaching out!" --check-only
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
| `--data-file <path>` | Request body for a create or update command, a JSON object. |
| `--yes` | Confirm a command that spends money, sends or deletes. |
| `--idempotency-key <key>` | Makes a rerun of a write safe. Required to add funds or buy a domain. |
| `--base-url <url>` | API address. Defaults to `POLITICAL_COMMS_BASE_URL`, else `https://api.politicalcomms.com/v1`. |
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
