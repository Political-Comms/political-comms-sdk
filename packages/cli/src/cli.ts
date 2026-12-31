import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { PoliticalCommsClient, PoliticalCommsError } from '@political-comms/sdk';
import { readQuestionsFile } from './surveyQuestions';
import {
  UsageError,
  kv,
  parseInteger,
  printJson,
  printList,
  str,
  table,
  type CliIO,
} from './output';
import { RESOURCE_COMMANDS, RESOURCE_HELP, subcommandsOf } from './resourceCommands';
import type {
  AddTagContactsResult,
  ContactListImportError,
  ListContactListsQuery,
  ContactCardPhone,
  CreateGenerationRequest,
  CreateProjectRequest,
  DraftStatus,
  CreateTagRequest,
  ProjectFollowUps,
  ReplyIssue,
  ReplyLeaning,
  ReplyReaction,
  ProjectSurveyResults,
  ScheduleTimezone,
  SendCheckWarning,
  SkipDay,
  SurveyQuestionInput,
  TagActivityEvent,
  TagContactsQueuedResult,
  TagContactsRequest,
  TriggerAudience,
} from '@political-comms/sdk';

/** The subset of the SDK the CLI uses. Injectable for tests. */
export type CliClient = Pick<
  PoliticalCommsClient,
  | 'createCardLink'
  | 'startSignup'
  | 'getSignup'
  | 'listOrganizations'
  | 'getHierarchy'
  | 'listProjects'
  | 'getProject'
  | 'getProjectStats'
  | 'getProjectSurveyResults'
  | 'getProjectThroughput'
  | 'getProjectSendCheck'
  | 'getProjectReport'
  | 'listDrafts'
  | 'getDraft'
  | 'submitDraft'
  | 'approveDraft'
  | 'rejectDraft'
  | 'createGeneration'
  | 'listProjectRecipients'
  | 'createProject'
  | 'testProject'
  | 'scheduleProject'
  | 'unscheduleProject'
  | 'pauseProject'
  | 'startProject'
  | 'endProject'
  | 'copyProject'
  | 'listContactLists'
  | 'getContactList'
  | 'downloadContactList'
  | 'deleteContactList'
  | 'listTags'
  | 'createTag'
  | 'renameTag'
  | 'deleteTag'
  | 'addTagContacts'
  | 'removeTagContacts'
  | 'tagContacts'
  | 'untagContacts'
  | 'listConversations'
  | 'getConversation'
  | 'listConversationMessages'
  | 'replyToConversation'
  | 'listMedia'
  | 'createContactCard'
  | 'createCalendarInvite'
  | 'getMedia'
  | 'deleteMedia'
  | 'getMessageStats'
  | 'getLedgerUsage'
  | 'listEmailDomains'
  | 'listWebhookEndpoints'
  | 'getWebhookEndpoint'
  | 'listEmailSenders'
  | 'listEmailSuppressions'
  | 'listEmailCampaigns'
  | 'getEmailCampaign'
  | 'getEmailCampaignStats'
  | 'listEmailTemplates'
  | 'getEmailTemplate'
  | 'getOrganization'
  | 'createOrganization'
  | 'updateOrganization'
  | 'listOrganizationsPage'
  | 'listBrands'
  | 'listBrandsPage'
  | 'getBrand'
  | 'createBrand'
  | 'updateBrand'
  | 'deleteBrand'
  | 'submitBrand'
  | 'vetBrand'
  | 'listCampaigns'
  | 'listCampaignsPage'
  | 'getCampaign'
  | 'createCampaign'
  | 'updateCampaign'
  | 'deleteCampaign'
  | 'submitCampaign'
  | 'deactivateCampaign'
  | 'listTrackingDomains'
  | 'listTrackingDomainsPage'
  | 'listPhoneNumbers'
  | 'listPhoneNumbersPage'
  | 'listTollFreeVerifications'
  | 'listTollFreeVerificationsPage'
  | 'getTollFreeVerification'
  | 'createTollFreeVerification'
  | 'updateTollFreeVerification'
  | 'deleteTollFreeVerification'
  | 'submitTollFreeVerification'
  | 'listCampaignVerifyRequests'
  | 'getCampaignVerifyRequest'
  | 'createCampaignVerifyRequest'
  | 'updateCampaignVerifyRequest'
  | 'deleteCampaignVerifyRequest'
  | 'submitCampaignVerifyRequest'
  | 'renewCampaignVerifyRequest'
  | 'verifyCampaignVerifyRequestPin'
  | 'resendCampaignVerifyRequestPin'
  | 'createWebhookEndpoint'
  | 'updateWebhookEndpoint'
  | 'deleteWebhookEndpoint'
  | 'rotateWebhookEndpointSecret'
  | 'testWebhookEndpoint'
  | 'listProjectsPage'
  | 'estimateProject'
  | 'approveProject'
  | 'rejectProject'
  | 'deleteProject'
  | 'updateConversation'
  | 'listContactListsPage'
  | 'listContactListMembers'
  | 'createUpload'
  | 'listPeople'
  | 'listPersonTimeline'
  | 'listTagsPage'
  | 'listMediaPage'
  | 'listSegments'
  | 'getSegment'
  | 'previewSegment'
  | 'createSegment'
  | 'updateSegment'
  | 'deleteSegment'
  | 'listTextTemplates'
  | 'getTextTemplate'
  | 'createTextTemplate'
  | 'updateTextTemplate'
  | 'deleteTextTemplate'
  | 'getEmailDomain'
  | 'createEmailDomain'
  | 'verifyEmailDomain'
  | 'deleteEmailDomain'
  | 'getEmailSender'
  | 'createEmailSender'
  | 'updateEmailSender'
  | 'deleteEmailSender'
  | 'updateEmailCampaign'
  | 'deleteEmailCampaign'
  | 'copyEmailCampaign'
  | 'approveEmailCampaign'
  | 'testEmailCampaign'
  | 'listEmailCampaignRecipients'
  | 'getEmailCampaignReport'
  | 'updateEmailTemplate'
  | 'deleteEmailTemplate'
  | 'testEmailTemplate'
  | 'listPrices'
  | 'listExports'
  | 'getExport'
  | 'createExport'
  | 'listAvailablePhoneNumbers'
  | 'createPhoneNumber'
  | 'getPhoneNumber'
  | 'updatePhoneNumber'
  | 'deletePhoneNumber'
  | 'listDomains'
  | 'createDomain'
  | 'getDomain'
  | 'deleteDomain'
  | 'verifyDomain'
  | 'getBalance'
  | 'updateBalance'
  | 'addFunds'
  | 'listLedgerEntries'
  | 'listInvoices'
  | 'listOptOuts'
  | 'createOptOut'
  | 'deleteOptOut'
  | 'listOptOutGroups'
  | 'createOptOutGroup'
  | 'updateOptOutGroup'
  | 'deleteOptOutGroup'
>;

export { kv, table, type CliIO };

export interface CliDeps {
  createClient?: (apiKey?: string) => CliClient;
  io?: CliIO;
  env?: NodeJS.ProcessEnv;
}

export const HELP = `Political Comms CLI

Usage:
  political-comms <command> [options]

Commands:
  auth check                       Verify the API key by listing organizations
  orgs list                        List organizations visible to the key
  hierarchy                        Show the organization hierarchy
  projects list                    List projects
  projects get <id>                Show one project
  projects throughput <id>         Carrier-limit estimate: recipients per
                                   carrier and how long AT&T takes
  projects recipients <id>         List who a project sent to (--status
                                   delivered|sent|failed, --search <phone
                                   prefix>, --tag-id, --limit, --cursor)
  projects send-check <id>         Advisory warnings and a send-time hint
                                   (--send-at, --timezone optional; warnings
                                   never block a send)
  projects stats <id>              Show delivery and engagement stats
  projects report <id>             Reply insights and A/B test figures
                                   (--sections insights,variants,links,timeline,
                                   errors; default insights,variants)
  projects survey-results <id>     Show survey results (survey projects only)
  projects create                  Create a project (see create flags)
  projects test <id>               Send a real, charged test message (--phone,
                                   repeatable; --set tag=value, repeatable;
                                   --yes); lists any opted-out numbers it skipped
  projects schedule <id>           Schedule a send (--send-at, --timezone,
                                   [--daily-cap-bypass])
  projects unschedule <id>         Remove a schedule
  projects pause <id>              Pause a running or scheduled send ([--reason])
  projects start <id>              Start or resume a triggered project
                                   (--audience current_and_new|new_only, required
                                   for a tag trigger's first start)
  projects end <id>                End a triggered project (final)
  projects copy <id>               Copy a project (drops lists, schedule, stats)
  contact-lists list               List contact lists (--channel text|email|all;
                                   default text)
  contact-lists get <id>           Show one contact list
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
                                   with [--organization-id]. Tagging into a tag
                                   with live triggers MESSAGES the newly tagged
                                   contacts: --fire-triggers or
                                   --no-fire-triggers (default: on for
                                   --identifier, off for --contact-list-id)
  tags remove <id> | --name <name> Untag contacts (same source flags as tags
                                   add; --name never creates a tag)
  conversations list               List conversations with an inbound message
                                   (--project, --organization-id, --since,
                                   --include-test, --limit, --cursor)
  conversations get <id>           Show one conversation
  conversations messages <id>      List messages in a conversation
                                   (--limit, --cursor)
  conversations reply <id>         Send a real, charged reply in a conversation
                                   (--text and/or --media-id, one required;
                                   --yes). --check-only checks the wording and
                                   sends nothing; it needs no --yes
  drafts list                      AI replies, newest first (--status
                                   pending|approved|sent|rejected, --project,
                                   --conversation, --organization-id, --limit,
                                   --cursor)
  drafts get <id>                  Show one draft and its record
  drafts submit                    Submit a reply your own AI wrote; nothing is
                                   sent until it is approved (--conversation,
                                   --text, [--in-reply-to <message id>],
                                   [--model <label>])
  drafts approve <id>              Approve a draft: sends a real, charged text
                                   (--updated-at <the value you read with the
                                   draft>; [--text] replaces the wording;
                                   --yes). A draft rewritten since then is not
                                   sent
  drafts reject <id>               Dismiss a draft; it is never sent
  generate broadcast               Write broadcast texts, charged one AI reply
                                   (--goal, --protocol, [--context,
                                   --max-segments, --project,
                                   --organization-id]); nothing is sent
  generate report-summary          Summarize a sent project (--project); free
  generate email-template          Write or revise an email, charged one email
                                   draft (--brief, --json; [--source-html-file
                                   <path>, --primary-color, --secondary-color,
                                   --accent-color, --organization-id,
                                   --idempotency-key]). If it times out, run the
                                   same command again with the same key
  media list                       List media files
  media get <id>                   Show one media file
  media delete <id>                Delete an unused media file (--yes)
  media create-contact-card        Build a contact card (.vcf) and save it to media
                                   (--phone "+15551234567:cell|work|home",
                                   repeatable, 1 to 3; --first-name, --last-name,
                                   --organization, --title, --email, --url,
                                   --photo-media-id; one name field required).
                                   Prints the media id to pass as --media-id
  media create-calendar-invite     Build a calendar invite (.ics) and save it to media
                                   (--title, --starts-at, --ends-at with a UTC
                                   offset or Z; --location, --url, --description)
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

More commands:
${RESOURCE_HELP}

Template and draft HTML is printed only with --json, so a body never floods
the terminal.

Whole lists (orgs, projects, contact-lists, tags, media, brands, campaigns,
tracking-domains, phone-numbers, toll-free-verifications) return everything, or
one page when --limit (1-100) or --cursor is given.

Commands marked --yes spend money, send something, or delete. They do nothing
without it.

Filters on existing lists:
  --organization-id                email domains, senders, suppressions,
                                   campaigns, templates and webhooks endpoints
                                   list
  --reply-reaction, --reply-issue, --reply-leaning
                                   conversations list

Create flags (projects create):
  --name <name>                    Project name (required)
  --organization-id <id>           Owning organization (required)
  --protocol <sms|mms>             Message protocol (required unless survey)
  --phone-number-id <id>           Sending number, repeatable (required)
  --contact-list-id <id>           Contact list, repeatable (this or --tag-id
                                   required)
  --tag-id <id>                    Also send to contacts carrying ANY of these
                                   tags, repeatable. A tagged phone is only sent
                                   to when it is on a live list this project's
                                   sender can use
  --require-tag-id <id>            Keep only contacts carrying ALL of these
                                   tags, repeatable
  --suppression-tag-id <id>        Leave out contacts carrying this tag,
                                   repeatable
  --skip-days <keys>               Comma-separated days not to send on, such as
                                   christmas_eve,christmas_day,black_friday
  --body <text>                    Message text (required unless survey or
                                   --variant)
  --variant <text>                 A/B test: one version of the message,
                                   repeatable (2 to 5), split evenly
                                   (broadcast only)
  --ai-responses                   AI writes a reply to each person who texts
                                   back, for approval; each is charged
  --ai-auto-send                   Send AI replies without approval (needs
                                   --ai-responses and --ai-reply-limit)
  --ai-reply-limit <n>             Most replies sent by itself per conversation
  --ai-disclosure                  First AI reply says it is from an
                                   automated assistant
  --goal <text>                    What a reply should move the person toward
  --context <text>                 Facts an AI reply may state
  --campaign-id <id>               10DLC campaign
  --brand-id <id>                  10DLC brand
  --channel <10dlc|toll-free>      Messaging channel (default 10dlc)
  --toll-free-verification-id <id> Toll-free verification (channel=toll-free)
  --suppression-list-id <id>       Suppression list, repeatable
  --media-id <id>                  Media file for MMS, repeatable (conversations reply: one)
  --follow-up <wait>=<text>        A follow-up text after the first message,
                                   repeatable, in order (up to 9). <wait> is
                                   <N>d (1-365 days, sent at --send-time in
                                   --timezone) or <N>h (1-72 hours), e.g.
                                   --follow-up '2d=Polls open at 7'. Each is
                                   charged when it sends. Text only: send
                                   follow-up media through the API
  --stop-on-reply                  A reply ends that person's follow-ups
  --stop-on-click                  A tracked-link click ends them (at least one
                                   of the two is required with --follow-up;
                                   an opt-out always ends them)
  --send-time <HH:MM>              Local time a day wait sends at (required with
                                   a <N>d follow-up)
  --timezone <iana tz>             Time zone of --send-time (required with a
                                   <N>d follow-up)
  --type <broadcast|survey>        Project type (default broadcast)
  --questions-file <path>          Survey questions, a JSON array (required with
                                   --type survey, which also requires
                                   --campaign-id and takes no --protocol,
                                   --body, --media-id, --brand-id, or follow-up
                                   flags). Format: see the README

Test flags (projects test):
  --phone <e164>                   Test recipient, repeatable
  --set <tag=value>                Merge-tag value for every --phone in this
                                   command, repeatable. When given, no contact
                                   is sampled from the project's lists; tags
                                   render from --set values with the normal
                                   fallback chain. Repeating the same tag keeps
                                   the last value.

Global options:
  --api-key <key>                  API key (default: POLITICAL_COMMS_API_KEY)
  --json                           Print the raw JSON response
  --data-file <path>               Request body, a JSON object, as the API
                                   reference describes it
  --yes                            Confirm a command marked --yes
  --idempotency-key <key>          Makes a rerun of a write safe: the same key
                                   and request are done once. Required to add
                                   funds or buy a domain
  --base-url <url>                 API address, for another API host (default:
                                   POLITICAL_COMMS_BASE_URL, else
                                   https://api.politicalcomms.com/v1)
  -h, --help                       Show this help

Exit codes: 0 success, 1 API error, 2 usage error`;

const ERROR_HINT = 'Hint: error codes are documented at https://politicalcomms.com/errors.md';

const PARSE_OPTIONS = {
  json: { type: 'boolean', default: false },
  'api-key': { type: 'string' },
  help: { type: 'boolean', short: 'h', default: false },
  name: { type: 'string' },
  'organization-id': { type: 'string' },
  'brand-id': { type: 'string' },
  'campaign-id': { type: 'string' },
  'toll-free-verification-id': { type: 'string' },
  channel: { type: 'string' },
  protocol: { type: 'string' },
  'phone-number-id': { type: 'string', multiple: true },
  'contact-list-id': { type: 'string', multiple: true },
  'suppression-list-id': { type: 'string', multiple: true },
  'tag-id': { type: 'string', multiple: true },
  'require-tag-id': { type: 'string', multiple: true },
  'suppression-tag-id': { type: 'string', multiple: true },
  'skip-days': { type: 'string' },
  identifier: { type: 'string', multiple: true },
  activity: { type: 'string' },
  'within-days': { type: 'string' },
  'media-id': { type: 'string', multiple: true },
  body: { type: 'string' },
  phone: { type: 'string', multiple: true },
  set: { type: 'string', multiple: true },
  'send-at': { type: 'string' },
  timezone: { type: 'string' },
  'daily-cap-bypass': { type: 'boolean', default: false },
  'follow-up': { type: 'string', multiple: true },
  'stop-on-reply': { type: 'boolean' },
  'stop-on-click': { type: 'boolean' },
  'send-time': { type: 'string' },
  'questions-file': { type: 'string' },
  // Two flags, not parseArgs allowNegative, which Node 20 before 20.16 lacks.
  'fire-triggers': { type: 'boolean' },
  'no-fire-triggers': { type: 'boolean' },
  audience: { type: 'string' },
  reason: { type: 'string' },
  from: { type: 'string' },
  to: { type: 'string' },
  scope: { type: 'string' },
  status: { type: 'string' },
  limit: { type: 'string' },
  search: { type: 'string' },
  project: { type: 'string' },
  since: { type: 'string' },
  'include-test': { type: 'boolean', default: false },
  cursor: { type: 'string' },
  text: { type: 'string' },
  type: { type: 'string' },
  variant: { type: 'string', multiple: true },
  'ai-responses': { type: 'boolean' },
  'ai-auto-send': { type: 'boolean' },
  'ai-reply-limit': { type: 'string' },
  'ai-disclosure': { type: 'boolean' },
  goal: { type: 'string' },
  context: { type: 'string' },
  conversation: { type: 'string' },
  'in-reply-to': { type: 'string' },
  'updated-at': { type: 'string' },
  model: { type: 'string' },
  'max-segments': { type: 'string' },
  sections: { type: 'string' },
  'first-name': { type: 'string' },
  'last-name': { type: 'string' },
  organization: { type: 'string' },
  title: { type: 'string' },
  email: { type: 'string' },
  url: { type: 'string' },
  'photo-media-id': { type: 'string' },
  'starts-at': { type: 'string' },
  'ends-at': { type: 'string' },
  location: { type: 'string' },
  description: { type: 'string' },
  'data-file': { type: 'string' },
  yes: { type: 'boolean' },
  token: { type: 'string' },
  pin: { type: 'string' },
  'appeal-reason': { type: 'string' },
  'owner-type': { type: 'string' },
  recipient: { type: 'string', multiple: true },
  'sender-id': { type: 'string' },
  'add-tag': { type: 'string', multiple: true },
  'remove-tag': { type: 'string', multiple: true },
  'mark-read': { type: 'boolean' },
  'check-only': { type: 'boolean' },
  ended: { type: 'boolean' },
  deliveries: { type: 'string' },
  'reply-reaction': { type: 'string' },
  'reply-issue': { type: 'string' },
  'reply-leaning': { type: 'string' },
  'base-url': { type: 'string' },
  'idempotency-key': { type: 'string' },
  amount: { type: 'string' },
  purpose: { type: 'string' },
  'replacement-id': { type: 'string' },
  'area-code': { type: 'string' },
  state: { type: 'string' },
  city: { type: 'string' },
  contains: { type: 'string' },
  brief: { type: 'string' },
  'source-html-file': { type: 'string' },
  'primary-color': { type: 'string' },
  'secondary-color': { type: 'string' },
  'accent-color': { type: 'string' },
  'organization-name': { type: 'string' },
  website: { type: 'string' },
  'agent-name': { type: 'string' },
  secret: { type: 'string' },
} as const;

export type Flags = {
  [K in keyof typeof PARSE_OPTIONS]?: (typeof PARSE_OPTIONS)[K] extends { multiple: true }
    ? string[]
    : (typeof PARSE_OPTIONS)[K] extends { type: 'boolean' }
      ? boolean
      : string;
};

export async function main(argv: string[], deps: CliDeps = {}): Promise<number> {
  const io: CliIO = deps.io ?? {
    out: (text) => process.stdout.write(text + '\n'),
    err: (text) => process.stderr.write(text + '\n'),
  };
  const env = deps.env ?? process.env;

  let flags: Flags;
  let positionals: string[];
  try {
    const parsed = parseArgs({ args: argv, options: PARSE_OPTIONS, allowPositionals: true, strict: true });
    flags = parsed.values as Flags;
    positionals = parsed.positionals;
  } catch (cause) {
    io.err(cause instanceof Error ? cause.message : String(cause));
    io.err('');
    io.err(HELP);
    return 2;
  }

  if (flags.help || positionals.length === 0) {
    io.out(HELP);
    return flags.help ? 0 : 2;
  }

  let client: CliClient;
  try {
    client = deps.createClient
      ? deps.createClient(flags['api-key'])
      : new PoliticalCommsClient({
          // Signing up is how a key is obtained, so those commands run without one.
          apiKey: positionals[0] === 'signup' ? null : (flags['api-key'] ?? env.POLITICAL_COMMS_API_KEY),
          // An empty variable means unset, not an empty address.
          baseUrl: flags['base-url'] || env.POLITICAL_COMMS_BASE_URL || undefined,
        });
  } catch (cause) {
    io.err(cause instanceof Error ? cause.message : String(cause));
    return 1;
  }

  try {
    return await dispatch(client, positionals, flags, io);
  } catch (cause) {
    if (cause instanceof UsageError) {
      io.err(cause.message);
      io.err('');
      io.err(HELP);
      return 2;
    }
    if (cause instanceof PoliticalCommsError) {
      io.err(`Error ${cause.code} (HTTP ${cause.statusCode}): ${cause.message}`);
      io.err(ERROR_HINT);
      return 1;
    }
    io.err(cause instanceof Error ? cause.message : String(cause));
    return 1;
  }
}

async function dispatch(client: CliClient, positionals: string[], flags: Flags, io: CliIO): Promise<number> {
  const [command, sub, arg, arg2] = positionals;

  const resource = await resourceCommand(client, positionals, flags, io);
  if (resource !== undefined) return resource;

  switch (command) {
    case 'auth': {
      requireSub(sub, ['check'], 'auth');
      const result = await client.listOrganizations();
      if (flags.json) return printJson(io, result);
      const orgs = result.data ?? [];
      io.out(`Credential OK. ${orgs.length} organization(s) visible.`);
      for (const org of orgs) io.out(`  ${str(org.display_name) || str(org.id)}`);
      return 0;
    }

    case 'orgs': {
      requireSub(sub, ['list'], 'orgs');
      return printList(
        io,
        flags,
        { all: () => client.listOrganizations(), page: (query) => client.listOrganizationsPage(query) },
        [
          { key: 'id', header: 'ID' },
          { key: 'display_name', header: 'NAME' },
          { key: 'status', header: 'STATUS' },
          { key: 'parent_org_name', header: 'PARENT' },
        ],
      );
    }

    case 'hierarchy': {
      const result = await client.getHierarchy({ organizationId: flags['organization-id'] });
      if (flags.json) return printJson(io, result);
      printHierarchy(result.data, io);
      return 0;
    }

    case 'projects':
      return projectsCommand(client, sub, arg, flags, io);

    case 'contact-lists': {
      requireSub(sub, ['list', 'get', 'download', 'delete'], 'contact-lists');
      if (sub === 'list') {
        const channel = flags.channel;
        if (channel !== undefined && channel !== 'text' && channel !== 'email' && channel !== 'all') {
          throw new UsageError('contact-lists list --channel must be text, email, or all.');
        }
        const filters: ListContactListsQuery = {
          organization_id: flags['organization-id'],
          brand_id: flags['brand-id'],
          channel,
        };
        return printList(
          io,
          flags,
          {
            all: () => client.listContactLists(filters),
            page: (query) => client.listContactListsPage({ ...filters, ...query }),
          },
          [
            { key: 'id', header: 'ID' },
            { key: 'name', header: 'NAME' },
            { key: 'channels', header: 'CHANNELS' },
            { key: 'created_at', header: 'CREATED' },
          ],
          (list) => ({ ...list, channels: list.channels?.join(',') }),
        );
      }
      if (sub === 'delete') {
        const id = requireArg(arg, 'contact-lists delete <id>');
        requireYes(flags, 'contact-lists delete', 'deletes the contact list, its phones and its emails');
        const result = await client.deleteContactList(id);
        if (flags.json) return printJson(io, result);
        io.out(`Deleted contact list ${str(result.data?.name) || id}.`);
        return 0;
      }
      if (sub === 'download') {
        const id = requireArg(arg, 'contact-lists download <id> --type original|analyzed');
        const type = flags.type;
        if (type !== 'original' && type !== 'analyzed') {
          throw new UsageError('contact-lists download requires --type original|analyzed.');
        }
        const csv = await client.downloadContactList(id, type);
        io.out(csv.replace(/\r?\n$/, ''));
        return 0;
      }
      const id = requireArg(arg, 'contact-lists get <id>');
      const result = await client.getContactList(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      const failures: Array<[string, ContactListImportError | null | undefined]> = [
        ['Import', result.data?.import?.error],
        ['Email import', result.data?.email?.error],
      ];
      for (const [side, error] of failures) {
        if (error) io.out(`${side} failed: ${error.message} (${error.code})`);
      }
      return 0;
    }

    case 'tags':
      return tagsCommand(client, sub, arg, flags, io);

    case 'conversations':
      return conversationsCommand(client, sub, arg, flags, io);

    case 'drafts':
      return draftsCommand(client, sub, arg, flags, io);

    case 'generate':
      return generateCommand(client, sub, flags, io);

    case 'media': {
      requireSub(sub, ['list', 'get', 'delete', 'create-contact-card', 'create-calendar-invite'], 'media');
      if (sub === 'create-contact-card' || sub === 'create-calendar-invite') {
        return mediaCreateCommand(client, sub, flags, io);
      }
      if (sub === 'list') {
        const filters = { organization_id: flags['organization-id'], brand_id: flags['brand-id'] };
        return printList(
          io,
          flags,
          { all: () => client.listMedia(filters), page: (query) => client.listMediaPage({ ...filters, ...query }) },
          [
            { key: 'id', header: 'ID' },
            { key: 'name', header: 'NAME' },
            { key: 'status', header: 'STATUS' },
            { key: 'org_name', header: 'ORG' },
          ],
        );
      }
      if (sub === 'delete') {
        const id = requireArg(arg, 'media delete <id>');
        requireYes(flags, 'media delete', 'deletes the media file');
        const result = await client.deleteMedia(id);
        if (flags.json) return printJson(io, result);
        io.out(`Deleted media ${str(result.data?.name) || id}.`);
        return 0;
      }
      const id = requireArg(arg, 'media get <id>');
      const result = await client.getMedia(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'stats': {
      requireSub(sub, ['messages'], 'stats');
      const range = dateRange(flags);
      const result = await client.getMessageStats({
        startDate: range.start,
        endDate: range.end,
        organizationId: flags['organization-id'],
        brandId: flags['brand-id'],
        campaignId: flags['campaign-id'],
      });
      if (flags.json) return printJson(io, result);
      io.out(`Message stats ${range.start} to ${range.end}`);
      io.out('');
      io.out('Totals:');
      io.out(indent(kv(result.data?.totals ?? {}), 2));
      const daily = Array.isArray(result.data?.daily) ? result.data.daily : [];
      io.out('');
      io.out(`Daily rows: ${daily.length}`);
      return 0;
    }

    case 'usage': {
      const range = dateRange(flags);
      const result = await client.getLedgerUsage({
        startDate: range.start,
        endDate: range.end,
        organizationId: flags['organization-id'],
      });
      if (flags.json) return printJson(io, result);
      io.out(`Usage ${range.start} to ${range.end}`);
      if (result.data?.organization_name) io.out(`Organization: ${str(result.data.organization_name)}`);
      io.out('');
      io.out('Totals:');
      io.out(indent(kv(result.data?.totals ?? {}), 2));
      const categories = Array.isArray(result.data?.by_category) ? result.data.by_category : [];
      if (categories.length > 0) {
        io.out('');
        io.out('By category:');
        io.out(indent(table(categories, autoColumns(categories)), 2));
      }
      return 0;
    }

    case 'webhooks':
      return webhooksCommand(client, sub, arg, arg2, flags, io);

    case 'email':
      return emailCommand(client, sub, arg, arg2, flags, io);

    default:
      // A group made only of resource commands: name its subcommands.
      if (command && subcommandsOf(command).length > 0) requireSub(sub, [], command);
      throw new UsageError(`Unknown command: ${command}`);
  }
}

/** The reads; the writes are in `resourceCommands.ts`. */
async function webhooksCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  arg2: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['endpoints'], 'webhooks');
  requireSub(arg, ['list', 'get'], 'webhooks endpoints');

  if (arg === 'get') {
    const id = requireArg(arg2, 'webhooks endpoints get <id>');
    const { deliveries } = flags;
    if (deliveries !== undefined && deliveries !== 'all' && deliveries !== 'failed') {
      throw new UsageError('webhooks endpoints get --deliveries must be all or failed.');
    }
    const result = await client.getWebhookEndpoint(id, deliveries && { deliveries });
    if (flags.json) return printJson(io, result);
    const { recent_deliveries: recent, ...endpoint } = result.data;
    io.out(kv({ ...endpoint, event_types: endpoint.event_types.join(',') }));
    if (recent) {
      io.out('');
      io.out('Recent deliveries:');
      io.out(
        table(recent, [
          { key: 'created_at', header: 'CREATED' },
          { key: 'event_type', header: 'EVENT' },
          { key: 'status', header: 'STATUS' },
          { key: 'http_status', header: 'HTTP' },
          { key: 'attempts', header: 'ATTEMPTS' },
          { key: 'error', header: 'ERROR' },
        ]),
      );
    }
    return 0;
  }

  const limit = flags.limit === undefined ? undefined : Number(flags.limit);
  if (limit !== undefined && !Number.isInteger(limit)) {
    throw new UsageError('--limit must be an integer');
  }
  const result = await client.listWebhookEndpoints({
    limit,
    cursor: flags.cursor,
    organization_id: flags['organization-id'],
  });
  if (flags.json) return printJson(io, result);
  io.out(
    table(
      (result.data?.data ?? []).map((endpoint) => ({
        ...endpoint,
        event_types: endpoint.event_types.join(','),
      })),
      [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'NAME' },
        { key: 'url', header: 'URL' },
        { key: 'enabled', header: 'ENABLED' },
        { key: 'failing_since', header: 'FAILING SINCE' },
        { key: 'disabled_reason', header: 'DISABLED REASON' },
      ],
    ),
  );
  if (result.data?.has_more) io.out(`More results: --cursor ${str(result.data.next_cursor)}`);
  return 0;
}

/** The email lists and reads; the other email commands are in `resourceCommands.ts`. */
async function emailCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  arg2: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(
    sub,
    ['domains', 'senders', 'suppressions', 'campaigns', 'templates'],
    'email',
  );
  const limit = flags.limit === undefined ? undefined : Number(flags.limit);
  if (limit !== undefined && !Number.isInteger(limit)) {
    throw new UsageError('--limit must be an integer');
  }

  switch (sub) {
    case 'domains': {
      requireSub(arg, ['list'], 'email domains');
      const result = await client.listEmailDomains({ limit, organization_id: flags['organization-id'] });
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'id', header: 'ID' },
          { key: 'domain', header: 'DOMAIN' },
          { key: 'status', header: 'STATUS' },
        ]),
      );
      return 0;
    }

    case 'senders': {
      requireSub(arg, ['list'], 'email senders');
      const result = flags['organization-id']
        ? await client.listEmailSenders({ organization_id: flags['organization-id'] })
        : await client.listEmailSenders();
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'id', header: 'ID' },
          { key: 'from_address', header: 'FROM' },
          { key: 'from_name', header: 'NAME' },
          { key: 'status', header: 'STATUS' },
        ]),
      );
      return 0;
    }

    case 'suppressions': {
      requireSub(arg, ['list'], 'email suppressions');
      const result = await client.listEmailSuppressions({
        limit,
        scope: flags.scope as 'org' | 'identity' | 'domain' | undefined,
        organization_id: flags['organization-id'],
      });
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'email', header: 'EMAIL' },
          { key: 'scope', header: 'SCOPE' },
          { key: 'reason', header: 'REASON' },
          { key: 'suppressed_at', header: 'SUPPRESSED' },
        ]),
      );
      return 0;
    }

    case 'templates': {
      requireSub(arg, ['list', 'get'], 'email templates');
      if (arg === 'list') {
        const result = await client.listEmailTemplates({
          limit,
          search: flags.search,
          organization_id: flags['organization-id'],
        });
        if (flags.json) return printJson(io, result);
        io.out(
          table(
            (result.data?.data ?? []).map((template) => ({
              ...template,
              subject: template.content?.subject,
            })),
            [
              { key: 'id', header: 'ID' },
              { key: 'name', header: 'NAME' },
              { key: 'subject', header: 'SUBJECT' },
              { key: 'updated_at', header: 'UPDATED' },
            ],
          ),
        );
        return 0;
      }
      const id = requireArg(arg2, 'email templates get <id>');
      const result = await client.getEmailTemplate(id);
      if (flags.json) return printJson(io, result);
      const template = result.data;
      // The HTML body is megabytes wide; --json is the way to get it.
      io.out(
        kv({
          id: template?.id,
          name: template?.name,
          description: template?.description,
          subject: template?.content?.subject,
          preheader: template?.content?.preheader,
          html_bytes: template?.content?.html?.length ?? 0,
          updated_at: template?.updated_at,
        }),
      );
      return 0;
    }

    case 'campaigns':
      return emailCampaignsCommand(client, arg, arg2, flags, io);

    default:
      throw new UsageError(`Unknown email command: ${String(sub)}`);
  }
}

async function emailCampaignsCommand(
  client: CliClient,
  arg: string | undefined,
  arg2: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(arg, ['list', 'get', 'stats'], 'email campaigns');
  const limit = flags.limit === undefined ? undefined : Number(flags.limit);

  if (arg === 'list') {
    const result = await client.listEmailCampaigns({
      limit,
      status: flags.status as never,
      organization_id: flags['organization-id'],
    });
    if (flags.json) return printJson(io, result);
    io.out(
      table(result.data?.data ?? [], [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'NAME' },
        { key: 'status', header: 'STATUS' },
        { key: 'audience_count', header: 'AUDIENCE' },
      ]),
    );
    return 0;
  }

  const id = requireArg(arg2, `email campaigns ${arg} <id>`);

  if (arg === 'get') {
    const result = await client.getEmailCampaign(id);
    if (flags.json) return printJson(io, result);
    const campaign = result.data;
    io.out(kv({
      id: campaign?.id,
      name: campaign?.name,
      status: campaign?.status,
      audience_count: campaign?.audience_count,
      scheduled_at: campaign?.scheduled_at,
      pause_reason: campaign?.pause_reason,
    }));
    const blocked = campaign?.blocked ?? [];
    if (blocked.length > 0) {
      io.out('');
      io.out('Blocked from scheduling:');
      for (const item of blocked) io.out(`  ${item.code}: ${item.message}`);
    }
    return 0;
  }

  const result = await client.getEmailCampaignStats(id);
  if (flags.json) return printJson(io, result);
  io.out(`Campaign ${str(result.data?.campaign_id)} (${str(result.data?.status)})`);
  io.out('');
  io.out('Tiles:');
  io.out(indent(kv(result.data?.tiles ?? {}), 2));
  return 0;
}

async function projectsCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['list', 'get', 'stats', 'report', 'survey-results', 'throughput', 'send-check', 'recipients', 'create', 'test', 'schedule', 'unschedule', 'pause', 'start', 'end', 'copy'], 'projects');

  switch (sub) {
    case 'list': {
      const filters = {
        organization_id: flags['organization-id'],
        brand_id: flags['brand-id'],
        campaign_id: flags['campaign-id'],
      };
      return printList(
        io,
        flags,
        { all: () => client.listProjects(filters), page: (query) => client.listProjectsPage({ ...filters, ...query }) },
        [
          { key: 'id', header: 'ID' },
          { key: 'name', header: 'NAME' },
          { key: 'campaign_name', header: 'CAMPAIGN' },
          { key: 'org_name', header: 'ORG' },
        ],
      );
    }

    case 'get': {
      const id = requireArg(arg, 'projects get <id>');
      const result = await client.getProject(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'stats': {
      const id = requireArg(arg, 'projects stats <id>');
      const result = await client.getProjectStats(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'report': {
      const id = requireArg(arg, 'projects report <id>');
      const result = await client.getProjectReport(id, { sections: flags.sections });
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'survey-results': {
      const id = requireArg(arg, 'projects survey-results <id>');
      const result = await client.getProjectSurveyResults(id);
      if (flags.json) return printJson(io, result);
      printSurveyResults(io, result.data);
      return 0;
    }

    case 'throughput': {
      const id = requireArg(arg, 'projects throughput <id>');
      const result = await client.getProjectThroughput(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'recipients': {
      const id = requireArg(arg, 'projects recipients <id>');
      const limit = flags.limit === undefined ? undefined : Number(flags.limit);
      if (limit !== undefined && !Number.isInteger(limit)) throw new UsageError('--limit must be an integer');
      const result = await client.listProjectRecipients(id, {
        limit,
        cursor: flags.cursor,
        status: flags.status as 'delivered' | 'sent' | 'failed' | undefined,
        search: flags.search,
        tag_id: flags['tag-id']?.[0],
      });
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'phone_number', header: 'PHONE' },
          { key: 'name', header: 'NAME' },
          { key: 'status', header: 'STATUS' },
          { key: 'failure_reason', header: 'FAILURE' },
        ]),
      );
      if (result.data?.next_cursor) io.out(`More: --cursor ${result.data.next_cursor}`);
      return 0;
    }

    case 'send-check': {
      const id = requireArg(arg, 'projects send-check <id>');
      const result = await client.getProjectSendCheck(id, {
        at: flags['send-at'],
        timezone: flags.timezone === undefined ? undefined : parseTimezone(flags.timezone),
      });
      if (flags.json) return printJson(io, result);
      const { warnings, send_time_hint } = result.data;
      printWarnings(io, warnings);
      if (send_time_hint) io.out(`Timing: ${send_time_hint.message}`);
      return 0;
    }

    case 'create': {
      const result = await client.createProject(createProjectRequest(flags));
      if (flags.json) return printJson(io, result);
      io.out(`Created project ${str(result.data?.project_id)} (status: ${str(result.data?.status)})`);
      return 0;
    }

    case 'test': {
      const id = requireArg(arg, 'projects test <id>');
      const phones = flags.phone ?? [];
      if (phones.length === 0) throw new UsageError('projects test requires at least one --phone');
      const mergeValues = parseMergeValues(flags.set);
      requireYes(flags, 'projects test', 'sends real, charged texts');
      const result = await client.testProject(id, {
        test_contacts: phones.map((phone) => (mergeValues ? { phone, merge_values: mergeValues } : { phone })),
      });
      if (flags.json) return printJson(io, result);
      // An A/B test sends, and charges, one message per version to each number.
      const sent = result.data?.test_messages;
      const queued = sent?.reduce((n, m) => n + (m.test_messages?.length ?? 1), 0) ?? phones.length;
      io.out(`Queued ${queued} test message(s) for project ${id}.`);
      for (const skipped of result.data?.opted_out ?? []) {
        io.out(`Not sent to ${skipped.phone}: ${skipped.message}`);
      }
      for (const missed of result.data?.not_queued ?? []) {
        const which = missed.variant ? ` (variant ${missed.variant})` : '';
        io.out(`Not sent to ${missed.phone}${which}: ${missed.message}`);
      }
      return 0;
    }

    case 'schedule': {
      const id = requireArg(arg, 'projects schedule <id>');
      if (!flags['send-at']) throw new UsageError('projects schedule requires --send-at <iso date-time>');
      if (!flags.timezone) throw new UsageError('projects schedule requires --timezone <iana tz>');
      const result = await client.scheduleProject(id, {
        scheduled_at: flags['send-at'],
        scheduled_timezone: parseTimezone(flags.timezone),
        // Opt-in only: omitted means T-Mobile recipients past the brand's
        // daily cap send at the reduced rate, which is the safe default.
        ...(flags['daily-cap-bypass'] ? { daily_cap_bypass: true } : {}),
      });
      if (flags.json) return printJson(io, result);
      io.out(
        `Scheduled project ${id} for ${str(result.data?.scheduled_at) || flags['send-at']} ` +
          `(${str(result.data?.scheduled_timezone) || flags.timezone}).` +
          (result.data?.daily_cap_bypass
            ? ' T-Mobile recipients will send at full speed past the brand daily carrier limit; ' +
              'a carrier rejection still pauses the project and rejected messages are still billed.'
            : ''),
      );
      return 0;
    }

    case 'unschedule': {
      const id = requireArg(arg, 'projects unschedule <id>');
      const result = await client.unscheduleProject(id);
      if (flags.json) return printJson(io, result);
      io.out(`Unscheduled project ${id} (status: ${str(result.data?.status)}).`);
      return 0;
    }

    case 'pause': {
      const id = requireArg(arg, 'projects pause <id>');
      const reason = str(flags.reason);
      const result = await client.pauseProject(id, reason ? { reason } : undefined);
      if (flags.json) return printJson(io, result);
      io.out(
        `Paused project ${id} (reason: ${str(result.data?.pause_reason) || 'manual'}). ` +
          'Resume with `projects schedule` (`projects start` for a triggered project).',
      );
      return 0;
    }

    case 'start': {
      const id = requireArg(arg, 'projects start <id>');
      const audience = flags.audience === undefined ? undefined : parseAudience(flags.audience);
      const result = await client.startProject(id, audience ? { audience } : undefined);
      if (flags.json) return printJson(io, result);
      io.out(`Started project ${id} (status: ${str(result.data?.status)}).`);
      for (const w of result.data?.warnings ?? []) io.out(`${w.code}: ${w.message} Fix: ${w.fix}`);
      return 0;
    }

    case 'end': {
      const id = requireArg(arg, 'projects end <id>');
      const result = await client.endProject(id);
      if (flags.json) return printJson(io, result);
      io.out(`Ended project ${id} (status: ${str(result.data?.status)}). Recipients still waiting are not sent.`);
      return 0;
    }

    case 'copy': {
      const id = requireArg(arg, 'projects copy <id>');
      const result = await client.copyProject(id);
      if (flags.json) return printJson(io, result);
      io.out(
        `Copied project ${id} to ${str(result.data?.project_id)} ` +
          `(name: ${str(result.data?.name)}, status: ${str(result.data?.status)}).`,
      );
      return 0;
    }

    default:
      throw new UsageError(`Unknown projects subcommand: ${sub}`);
  }
}

const ACTIVITY_EVENTS: readonly TagActivityEvent[] = ['donated', 'clicked', 'responded', 'sent'];

function missingFlags(command: string, required: Array<[string, unknown]>): void {
  const missing = required.filter(([, value]) => value === undefined).map(([flag]) => flag);
  if (missing.length > 0) throw new UsageError(`${command} is missing required flags: ${missing.join(', ')}`);
}

function refuseFlags(flags: Flags, names: Array<keyof Flags>, why: string): void {
  const sent = names.filter((name) => flags[name] !== undefined).map((name) => `--${name}`);
  if (sent.length > 0) throw new UsageError(`${why}: remove ${sent.join(', ')}`);
}

const SURVEY_FLAGS: Array<keyof Flags> = ['questions-file'];
const MESSAGE_FLAGS: Array<keyof Flags> = [
  'protocol', 'body', 'media-id', 'brand-id', 'toll-free-verification-id', 'follow-up', 'stop-on-reply',
  'stop-on-click', 'send-time', 'timezone', 'variant', 'ai-responses', 'ai-auto-send', 'ai-reply-limit',
  'ai-disclosure', 'goal', 'context',
];

/** The API names an unknown key in its 400, so the CLI only splits the list. */
function skipDays(value: string | undefined): SkipDay[] | undefined {
  if (value === undefined) return undefined;
  return value.split(',').map((key) => key.trim()).filter(Boolean) as SkipDay[];
}

function createProjectRequest(flags: Flags): CreateProjectRequest {
  if (flags.type !== undefined && flags.type !== 'broadcast' && flags.type !== 'survey') {
    throw new UsageError('--type must be broadcast or survey');
  }
  if (flags.channel !== undefined && flags.channel !== '10dlc' && flags.channel !== 'toll-free') {
    throw new UsageError('--channel must be 10dlc or toll-free');
  }
  const audience = {
    contact_list_ids: flags['contact-list-id'],
    suppression_list_ids: flags['suppression-list-id'],
    tag_ids: flags['tag-id'],
    require_tag_ids: flags['require-tag-id'],
    suppression_tag_ids: flags['suppression-tag-id'],
    skip_days: skipDays(flags['skip-days']),
  };
  const common: Array<[string, unknown]> = [
    ['--name', flags.name],
    ['--organization-id', flags['organization-id']],
    ['--phone-number-id', flags['phone-number-id']?.[0]],
    ['--contact-list-id or --tag-id', flags['contact-list-id']?.[0] ?? flags['tag-id']?.[0]],
  ];
  if (flags.type === 'survey') {
    refuseFlags(flags, MESSAGE_FLAGS, 'A survey sends --questions-file, not a message');
    missingFlags('projects create --type survey', [
      ...common,
      ['--campaign-id', flags['campaign-id']],
      ['--questions-file', flags['questions-file']],
    ]);
    return {
      type: 'survey',
      organization_id: flags['organization-id']!,
      campaign_id: flags['campaign-id']!,
      channel: flags.channel,
      phone_number_ids: flags['phone-number-id']!,
      name: flags.name!,
      ...audience,
      questions: questionsFromFile(flags['questions-file']!),
    };
  }
  refuseFlags(flags, SURVEY_FLAGS, 'Only a survey takes questions; add --type survey');
  missingFlags('projects create', [
    ...common,
    ['--protocol', flags.protocol],
    ['--body or --variant', flags.body ?? flags.variant?.[0]],
  ]);
  if (flags.protocol !== 'sms' && flags.protocol !== 'mms') {
    throw new UsageError('--protocol must be sms or mms');
  }
  return {
    organization_id: flags['organization-id']!,
    channel: flags.channel,
    brand_id: flags['brand-id'],
    campaign_id: flags['campaign-id'],
    toll_free_verification_id: flags['toll-free-verification-id'],
    phone_number_ids: flags['phone-number-id']!,
    name: flags.name!,
    protocol: flags.protocol,
    ...audience,
    media_ids: flags['media-id'],
    message_text: flags.body!,
    variants: flags.variant?.map((message_text) => ({ message_text })),
    ai_responses_enabled: flags['ai-responses'],
    ai_auto_send: flags['ai-auto-send'],
    ai_reply_limit: parseInteger(flags['ai-reply-limit'], '--ai-reply-limit'),
    ai_disclosure_enabled: flags['ai-disclosure'],
    goal: flags.goal,
    additional_context: flags.context,
    follow_ups: followUpsRequest(flags),
    scheduled_timezone: flags.timezone === undefined ? undefined : parseTimezone(flags.timezone),
    sequence_send_time: flags['send-time'],
  };
}

/** A bad file is a usage error: nothing was sent. */
function questionsFromFile(path: string): SurveyQuestionInput[] {
  try {
    return readQuestionsFile(path);
  } catch (cause) {
    throw new UsageError(cause instanceof Error ? cause.message : String(cause));
  }
}

function createTagRequest(flags: Flags): CreateTagRequest {
  const organization_id = flags['organization-id'];
  if (flags.name !== undefined && flags.activity !== undefined) {
    throw new UsageError('tags create takes --name or --activity, not both');
  }
  if (flags.name !== undefined) {
    if (flags['within-days'] !== undefined) throw new UsageError('--within-days applies to --activity tags only');
    return { name: flags.name, organization_id };
  }
  const event = ACTIVITY_EVENTS.find((candidate) => candidate === flags.activity);
  if (!event) {
    throw new UsageError(`tags create requires --name <name> or --activity ${ACTIVITY_EVENTS.join('|')}`);
  }
  const days = flags['within-days'] === undefined ? undefined : Number(flags['within-days']);
  if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > 365)) {
    throw new UsageError('--within-days must be an integer from 1 to 365');
  }
  return { activity_event: event, within_days: days, organization_id };
}

/** The API takes exactly one source, so a mix or a second list is refused here. */
function tagContactsRequest(flags: Flags, usage: string): TagContactsRequest {
  const identifiers = flags.identifier ?? [];
  const lists = flags['contact-list-id'] ?? [];
  if (identifiers.length > 0 && lists.length === 0) return { identifiers };
  if (identifiers.length === 0 && lists.length === 1) return { contact_list_id: lists[0]! };
  throw new UsageError(`${usage} takes --identifier (repeatable) or one --contact-list-id`);
}

/** A list source runs in the background (202) and has no counts yet; printing "0" would read as a result. */
function queuedLine(action: 'Tagging' | 'Untagging', result: TagContactsQueuedResult): string {
  return (
    `${action} queued (job ${result.job_id}). The tag's member count in \`tags list\` ` +
    'updates when it finishes.'
  );
}

function addedLine(result: AddTagContactsResult): string {
  if (result.queued) {
    const firing = result.fire_triggers ? " Newly tagged contacts enter the tag's live triggers." : '';
    return queuedLine('Tagging', result) + firing;
  }
  const entered = result.triggers ? ` Entered ${str(result.triggers.entered)} into live triggers.` : '';
  return `Tagged ${str(result.added)} contact(s); ${str(result.invalid)} invalid.${entered}`;
}

/** Omitted unless a flag says so: the API's default depends on the source. */
function fireTriggers(flags: Flags): { fire_triggers?: boolean } {
  if (flags['fire-triggers'] && flags['no-fire-triggers']) {
    throw new UsageError('Use --fire-triggers or --no-fire-triggers, not both');
  }
  if (flags['fire-triggers']) return { fire_triggers: true };
  if (flags['no-fire-triggers']) return { fire_triggers: false };
  return {};
}

const FOLLOW_UP_RE = /^(\d+)([dh])=([\s\S]+)$/;

/** Repeated `--follow-up <N>d=<text>` or `<N>h=<text>`, in order. The API checks the bounds. */
function followUpsRequest(flags: Flags): ProjectFollowUps | undefined {
  const entries = flags['follow-up'] ?? [];
  const stopOnReply = flags['stop-on-reply'] === true;
  const stopOnClick = flags['stop-on-click'] === true;
  if (entries.length === 0) {
    if (stopOnReply || stopOnClick) throw new UsageError('--stop-on-reply and --stop-on-click need --follow-up');
    return undefined;
  }
  if (!stopOnReply && !stopOnClick) {
    throw new UsageError('--follow-up needs --stop-on-reply, --stop-on-click, or both');
  }
  const steps = entries.map((entry) => {
    const match = FOLLOW_UP_RE.exec(entry);
    if (!match) throw new UsageError(`--follow-up must be <N>d=<text> or <N>h=<text>, got: ${entry}`);
    const unit: 'days' | 'hours' = match[2] === 'd' ? 'days' : 'hours';
    return { message_text: match[3]!, wait: { unit, amount: Number(match[1]) } };
  });
  return { steps, stop_on_reply: stopOnReply, stop_on_click: stopOnClick };
}

const AUDIENCES: readonly TriggerAudience[] = ['current_and_new', 'new_only'];

function parseAudience(value: string): TriggerAudience {
  const match = AUDIENCES.find((audience) => audience === value);
  if (!match) throw new UsageError(`--audience must be ${AUDIENCES.join(' or ')}`);
  return match;
}

/** `tags add|remove` address a tag by its id argument or by --name, never both. */
function tagTarget(arg: string | undefined, flags: Flags, usage: string): { id: string } | { name: string } {
  if (arg !== undefined && flags.name !== undefined) throw new UsageError(`${usage} takes <id> or --name, not both`);
  if (flags.name !== undefined) return { name: flags.name };
  return { id: requireArg(arg, `${usage} <id> | --name <name>`) };
}

/** Tags label contacts. Every tag carries its organization; a parent key may name a sub-organization. */
async function tagsCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['list', 'create', 'rename', 'delete', 'add', 'remove'], 'tags');

  switch (sub) {
    case 'list': {
      const filters = { organization_id: flags['organization-id'] };
      return printList(
        io,
        flags,
        { all: () => client.listTags(filters), page: (query) => client.listTagsPage({ ...filters, ...query }) },
        [
          { key: 'id', header: 'ID' },
          { key: 'name', header: 'NAME' },
          { key: 'kind', header: 'KIND' },
          { key: 'rule', header: 'RULE' },
          { key: 'members', header: 'MEMBERS' },
          { key: 'triggers', header: 'LIVE TRIGGERS' },
        ],
        (tag) => ({
          ...tag,
          rule: tag.activity_event ? `${tag.activity_event}${tag.within_days ? ` in ${tag.within_days} days` : ''}` : '',
          members: tag.member_count_capped ? `${str(tag.member_count)}+` : tag.member_count,
          triggers: (tag.live_triggers ?? []).map((item) => `${item.name} (${item.channel})`).join(', '),
        }),
      );
    }

    case 'create': {
      const result = await client.createTag(createTagRequest(flags));
      if (flags.json) return printJson(io, result);
      io.out(`Tag ${str(result.data?.name)} (${str(result.data?.id)}, ${str(result.data?.kind)}).`);
      return 0;
    }

    case 'rename': {
      const id = requireArg(arg, 'tags rename <id> --name <name>');
      if (flags.name === undefined) throw new UsageError('tags rename requires --name <name>');
      const result = await client.renameTag(id, { name: flags.name });
      if (flags.json) return printJson(io, result);
      io.out(`Renamed tag ${id} to ${str(result.data?.name)}.`);
      return 0;
    }

    case 'delete': {
      const id = requireArg(arg, 'tags delete <id>');
      requireYes(flags, 'tags delete', 'deletes the tag and takes it off every contact');
      const result = await client.deleteTag(id);
      if (flags.json) return printJson(io, result);
      io.out(`Deleted tag ${id}.`);
      return 0;
    }

    case 'add': {
      const target = tagTarget(arg, flags, 'tags add');
      const source = { ...tagContactsRequest(flags, 'tags add'), ...fireTriggers(flags) };
      if ('name' in target) {
        const result = await client.tagContacts({ ...source, ...target, organization_id: flags['organization-id'] });
        if (flags.json) return printJson(io, result);
        const tag = result.data.tag;
        io.out(
          `${result.data.created ? 'Created' : 'Used existing'} tag ${str(tag?.name)} (${str(tag?.id)}). ` +
            addedLine(result.data),
        );
        return 0;
      }
      const result = await client.addTagContacts(target.id, source);
      if (flags.json) return printJson(io, result);
      io.out(addedLine(result.data));
      return 0;
    }

    case 'remove': {
      const target = tagTarget(arg, flags, 'tags remove');
      if (flags['fire-triggers'] || flags['no-fire-triggers']) {
        throw new UsageError('tags remove takes no --fire-triggers: untagging never fires a trigger');
      }
      const source = tagContactsRequest(flags, 'tags remove');
      const result =
        'name' in target
          ? await client.untagContacts({ ...source, ...target, organization_id: flags['organization-id'] })
          : await client.removeTagContacts(target.id, source);
      if (flags.json) return printJson(io, result);
      io.out(
        result.data.queued
          ? queuedLine('Untagging', result.data)
          : `Untagged ${str(result.data.removed)} contact(s); ${str(result.data.not_tagged)} were not tagged, ` +
              `${str(result.data.invalid)} invalid.`,
      );
      return 0;
    }

    default:
      throw new UsageError(`Unknown tags subcommand: ${sub}`);
  }
}

/** Project summary line, then one block per question with its options and the "other" bucket. */
function printSurveyResults(io: CliIO, data: ProjectSurveyResults | undefined): void {
  if (!data) return;
  io.out(
    kv({
      name: data.name,
      status: data.status,
      total_recipients: data.total_recipients,
      completion_rate: data.completion_rate,
      dropoff_rate: data.dropoff_rate,
    }),
  );
  for (const q of data.results ?? []) {
    io.out('');
    io.out(`Q${q.sequence}. ${q.question_text} (${q.total_responses} responses)`);
    for (const o of q.option_results ?? []) {
      io.out(`  ${o.label}: ${o.count} (${o.percentage}%)`);
    }
    io.out(`  Other: ${q.other_count} (${q.other_percentage}%)`);
  }
}

/**
 * Conversations. A conversation is one thread between one of your sending
 * numbers and one contact, created by a project send. `reply` sends a real
 * SMS and incurs cost; the rest are reads.
 */
async function conversationsCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['list', 'get', 'messages', 'reply'], 'conversations');
  const limit = flags.limit === undefined ? undefined : Number(flags.limit);
  if (limit !== undefined && !Number.isInteger(limit)) {
    throw new UsageError('--limit must be an integer');
  }

  switch (sub) {
    case 'list': {
      const result = await client.listConversations({
        organization_id: flags['organization-id'],
        project_id: flags.project,
        updated_since: flags.since,
        include_test: flags['include-test'],
        limit,
        cursor: flags.cursor,
        reply_reaction: flags['reply-reaction'] as ReplyReaction | undefined,
        reply_issue: flags['reply-issue'] as ReplyIssue | undefined,
        reply_leaning: flags['reply-leaning'] as ReplyLeaning | undefined,
      });
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'conversation_id', header: 'ID' },
          { key: 'status', header: 'STATUS' },
          { key: 'from', header: 'FROM' },
          { key: 'to', header: 'TO' },
          { key: 'last_inbound_at', header: 'LAST INBOUND' },
        ]),
      );
      return 0;
    }

    case 'get': {
      const id = requireArg(arg, 'conversations get <id>');
      const result = await client.getConversation(id);
      if (flags.json) return printJson(io, result);
      io.out(kv(result.data));
      return 0;
    }

    case 'messages': {
      const id = requireArg(arg, 'conversations messages <id>');
      const result = await client.listConversationMessages(id, { limit, cursor: flags.cursor });
      if (flags.json) return printJson(io, result);
      io.out(
        table(result.data?.data ?? [], [
          { key: 'message_id', header: 'ID' },
          { key: 'direction', header: 'DIRECTION' },
          { key: 'status', header: 'STATUS' },
          { key: 'text', header: 'TEXT' },
        ]),
      );
      return 0;
    }

    case 'reply': {
      const id = requireArg(arg, 'conversations reply <id>');
      const mediaIds = flags['media-id'] ?? [];
      if (!flags.text?.trim() && mediaIds.length === 0) {
        throw new UsageError('conversations reply requires --text "<text>" or --media-id <id>');
      }
      const reply = {
        ...(flags.text ? { text: flags.text } : {}),
        ...(mediaIds.length ? { media_ids: mediaIds } : {}),
      };
      if (flags['check-only']) {
        const check = await client.replyToConversation(id, { ...reply, check_only: true });
        if (flags.json) return printJson(io, check);
        printWarnings(io, check.data.warnings);
        return 0;
      }
      requireYes(flags, 'conversations reply', 'sends a real, charged text');
      const result = await client.replyToConversation(id, reply);
      if (flags.json) return printJson(io, result);
      io.out(`Sent reply ${str(result.data?.message_id)} in conversation ${id}.`);
      return 0;
    }

    default:
      throw new UsageError(`Unknown conversations subcommand: ${sub}`);
  }
}

/** `approve` sends a real SMS and `generate broadcast` is charged; `submit` and `reject` send nothing. */
async function draftsCommand(
  client: CliClient,
  sub: string | undefined,
  arg: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['list', 'get', 'submit', 'approve', 'reject'], 'drafts');

  if (sub === 'list') {
    const result = await client.listDrafts({
      organization_id: flags['organization-id'],
      project_id: flags.project,
      conversation_id: flags.conversation,
      status: flags.status as DraftStatus | undefined,
      limit: parseInteger(flags.limit, '--limit'),
      cursor: flags.cursor,
    });
    if (flags.json) return printJson(io, result);
    io.out(
      table(result.data?.data ?? [], [
        { key: 'draft_id', header: 'ID' },
        { key: 'status', header: 'STATUS' },
        { key: 'origin', header: 'ORIGIN' },
        { key: 'updated_at', header: 'UPDATED' },
        { key: 'text', header: 'TEXT' },
      ]),
    );
    if (result.data?.next_cursor) io.out(`More: --cursor ${result.data.next_cursor}`);
    return 0;
  }

  if (sub === 'submit') {
    const result = await client.submitDraft({
      conversation_id: requireFlag(flags.conversation, '--conversation'),
      text: requireFlag(flags.text, '--text'),
      in_reply_to_message_id: flags['in-reply-to'],
      model: flags.model,
    });
    if (flags.json) return printJson(io, result);
    io.out(`Submitted draft ${str(result.data?.draft_id)}; it is not sent until approved.`);
    return 0;
  }

  const id = requireArg(arg, `drafts ${sub} <id>`);
  if (sub === 'get') {
    const result = await client.getDraft(id);
    if (flags.json) return printJson(io, result);
    io.out(kv(result.data));
    return 0;
  }
  if (sub === 'approve') {
    const updatedAt = requireFlag(flags['updated-at'], '--updated-at');
    requireYes(flags, 'drafts approve', 'sends a real, charged text');
    const result = await client.approveDraft(id, {
      updated_at: updatedAt,
      ...(flags.text && { text: flags.text }),
    });
    if (flags.json) return printJson(io, result);
    io.out(`Approved draft ${id}; sent message ${str(result.data?.message_id)}.`);
    return 0;
  }
  const result = await client.rejectDraft(id);
  if (flags.json) return printJson(io, result);
  io.out(`Rejected draft ${id}.`);
  return 0;
}

async function generateCommand(
  client: CliClient,
  sub: string | undefined,
  flags: Flags,
  io: CliIO,
): Promise<number> {
  requireSub(sub, ['broadcast', 'report-summary', 'email-template'], 'generate');
  let request: CreateGenerationRequest;
  if (sub === 'email-template') {
    request = emailTemplateRequest(flags);
    // The answer can outlast one call, and only the same key collects the paid email.
    if (!flags['idempotency-key']) {
      throw new UsageError(
        'generate email-template requires --idempotency-key <key>, a value you choose. If the answer says the ' +
          'email is still being written, or the call times out, run the same command again with the same key',
      );
    }
  } else if (sub === 'report-summary') {
    request = { kind: 'report_summary', project_id: requireFlag(flags.project, '--project') };
  } else {
    const protocol = requireFlag(flags.protocol, '--protocol');
    if (protocol !== 'sms' && protocol !== 'mms') throw new UsageError('--protocol must be sms or mms');
    request = {
      kind: 'broadcast',
      goal: requireFlag(flags.goal, '--goal'),
      protocol,
      context: flags.context,
      max_segments: parseInteger(flags['max-segments'], '--max-segments'),
      project_id: flags.project,
      organization_id: flags['organization-id'],
    };
  }
  const key = flags['idempotency-key'];
  const result = await client.createGeneration(request, ...(key ? [{ idempotencyKey: key }] : []));
  if (flags.json) return printJson(io, result);
  if (result.data.kind === 'report_summary') {
    io.out(result.data.summary);
    return 0;
  }
  // An email answers only an email-template request, which always prints as JSON.
  if (result.data.kind === 'email_template') return printJson(io, result);
  for (const variant of result.data.variants) {
    io.out(`${variant.message_text} (${variant.segments} part(s))`);
    for (const w of variant.warnings) io.out(`  ${w.code}: ${w.message}`);
  }
  return 0;
}

/** HTML is printed only with --json, so without it a charged email would be thrown away. */
function emailTemplateRequest(flags: Flags): CreateGenerationRequest {
  if (!flags.json) throw new UsageError('generate email-template requires --json, which carries the email HTML');
  const colors = {
    primary: flags['primary-color'],
    secondary: flags['secondary-color'],
    accent: flags['accent-color'],
  };
  const path = flags['source-html-file'];
  let source_html: string | undefined;
  try {
    source_html = path === undefined ? undefined : readFileSync(path, 'utf8');
  } catch (cause) {
    throw new UsageError(`--source-html-file ${path}: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
  return {
    kind: 'email_template',
    brief: requireFlag(flags.brief, '--brief'),
    brand_colors: Object.values(colors).some(Boolean) ? colors : undefined,
    source_html,
    organization_id: flags['organization-id'],
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Undefined when the words name no command in `RESOURCE_COMMANDS`. */
async function resourceCommand(
  client: CliClient,
  positionals: string[],
  flags: Flags,
  io: CliIO,
): Promise<number | undefined> {
  const size = [3, 2].find((n) => Object.hasOwn(RESOURCE_COMMANDS, positionals.slice(0, n).join(' ')));
  if (size === undefined) return undefined;
  const name = positionals.slice(0, size).join(' ');
  const command = RESOURCE_COMMANDS[name]!;
  const id = command.takesId ? requireArg(positionals[size], `${name} <id>`) : '';
  const confirm = typeof command.yes === 'function' ? command.yes(flags) : command.yes;
  if (confirm) requireYes(flags, name, confirm);
  return command.run({ client, id, flags, io });
}

/** `what` completes the sentence that starts with the command's name. */
function requireYes(flags: Flags, name: string, what: string): void {
  if (!flags.yes) throw new UsageError(`${name} ${what}. Add --yes to run it.`);
}

function printWarnings(io: CliIO, warnings: SendCheckWarning[]): void {
  if (warnings.length === 0) io.out('No warnings.');
  for (const w of warnings) {
    io.out(`${w.severity ? `[${w.severity}] ` : ''}${w.code}: ${w.message} Fix: ${w.fix}`);
  }
}

async function mediaCreateCommand(
  client: CliClient,
  sub: 'create-contact-card' | 'create-calendar-invite',
  flags: Flags,
  io: CliIO,
): Promise<number> {
  const scope = { organization_id: flags['organization-id'], brand_id: flags['brand-id'] };
  const result =
    sub === 'create-contact-card'
      ? await client.createContactCard({
          first_name: flags['first-name'],
          last_name: flags['last-name'],
          organization: flags.organization,
          title: flags.title,
          phones: parseContactCardPhones(flags.phone ?? []),
          email: flags.email,
          url: flags.url,
          photo_media_id: flags['photo-media-id'],
          ...scope,
        })
      : await client.createCalendarInvite({
          title: requireFlag(flags.title, '--title'),
          starts_at: requireFlag(flags['starts-at'], '--starts-at'),
          ends_at: requireFlag(flags['ends-at'], '--ends-at'),
          location: flags.location,
          url: flags.url,
          description: flags.description,
          ...scope,
        });
  if (flags.json) return printJson(io, result);
  io.out(`Created ${str(result.data?.name)}. Attach it with --media-id ${str(result.data?.media_id)}.`);
  return 0;
}

/** `--phone "+15551234567:work"`; the type defaults to cell. */
function parseContactCardPhones(values: string[]): ContactCardPhone[] {
  if (values.length < 1 || values.length > 3) {
    throw new UsageError('media create-contact-card takes 1 to 3 --phone values, like "+15551234567:cell"');
  }
  return values.map((value) => {
    const [number = '', type = 'cell'] = value.split(':');
    if (type !== 'cell' && type !== 'work' && type !== 'home') {
      throw new UsageError(`--phone type must be cell, work or home, got "${type}"`);
    }
    return { number, type };
  });
}

function requireFlag(value: string | undefined, flag: string): string {
  if (!value) throw new UsageError(`This command requires ${flag}`);
  return value;
}

function requireSub(sub: string | undefined, allowed: string[], command: string): void {
  if (!sub || !allowed.includes(sub)) {
    const known = [...new Set([...allowed, ...subcommandsOf(command)])];
    throw new UsageError(`Usage: political-comms ${command} <${known.join('|')}>`);
  }
}

/** The six US zones the API accepts. Rejected here so the error names the flag. */
const SCHEDULE_TIMEZONES: readonly ScheduleTimezone[] = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
];

function parseTimezone(value: string): ScheduleTimezone {
  const match = SCHEDULE_TIMEZONES.find((zone) => zone === value);
  if (!match) {
    throw new UsageError(
      `--timezone must be one of: ${SCHEDULE_TIMEZONES.join(', ')}`,
    );
  }
  return match;
}

function requireArg(arg: string | undefined, usage: string): string {
  if (!arg) throw new UsageError(`Usage: political-comms ${usage}`);
  return arg;
}

/**
 * Builds a merge_values object from repeated `--set tag=value` flags. Splits each entry on
 * the first `=` only; a repeated tag keeps the last value. Returns undefined when no --set
 * flags were given, so callers can omit merge_values entirely.
 */
function parseMergeValues(entries: string[] | undefined): Record<string, string> | undefined {
  if (!entries || entries.length === 0) return undefined;
  const values: Record<string, string> = {};
  for (const entry of entries) {
    const index = entry.indexOf('=');
    if (index === -1) throw new UsageError(`--set must be tag=value, got: ${entry}`);
    const tag = entry.slice(0, index);
    const value = entry.slice(index + 1);
    values[tag] = value;
  }
  return values;
}

function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return text
    .split('\n')
    .map((line) => (line.length > 0 ? pad + line : line))
    .join('\n');
}

function autoColumns(rows: Array<Record<string, unknown>>): Array<{ key: string; header: string }> {
  const keys = new Set<string>();
  for (const row of rows) for (const key of Object.keys(row)) keys.add(key);
  return [...keys].map((key) => ({ key, header: key.toUpperCase() }));
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateRange(flags: Flags): { start: string; end: string } {
  return {
    start: flags.from ?? isoDate(new Date(Date.now() - 30 * 86_400_000)),
    end: flags.to ?? isoDate(new Date()),
  };
}

function printHierarchy(node: unknown, io: CliIO, depth = 0): void {
  const record = (node ?? {}) as Record<string, unknown>;
  const label = str(record.display_name) || str(record.id) || '(unnamed)';
  const suffix = record.display_name && record.id ? ` (${str(record.id)})` : '';
  io.out(`${'  '.repeat(depth)}- ${label}${suffix}`);
  if (Array.isArray(record.brands)) {
    for (const brand of record.brands) {
      const b = (brand ?? {}) as Record<string, unknown>;
      io.out(`${'  '.repeat(depth + 1)}* brand: ${str(b.brand_name) || str(b.id) || '(unnamed)'}`);
    }
  }
  if (Array.isArray(record.children)) {
    for (const child of record.children) printHierarchy(child, io, depth + 1);
  }
}
