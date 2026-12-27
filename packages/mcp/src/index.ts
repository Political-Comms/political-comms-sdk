import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import {
  PoliticalCommsClient,
  PoliticalCommsError,
  type ContactCardPhone,
  type ContactListConsentSource,
  type CreateGenerationRequest,
  type DraftStatus,
  type ProjectVariantInput,
  type ContactListImportPurpose,
  type ImportContactListRequest,
  type ListContactListsQuery,
  type CreateProjectRequest,
  type CreateTagRequest,
  type MergeTagMapping,
  type TagActivityEvent,
  type AddTagContactsRequest,
  type ProjectFollowUps,
  type CreateSurveyProjectRequest,
  type SurveyQuestionInput,
  type TagContactsRequest,
  type TrackedLink,
  type Trigger,
  type TriggerAudience,
  type ScheduleTimezone,
  type SkipDay,
} from '@political-comms/sdk';
import { DOCS_TOOLS, DOCS_TOOL_NAMES, createDocsClient } from './docs.js';

const SERVER_INSTRUCTIONS =
  'Political Comms is a direct-to-carrier political texting platform for US campaigns, PACs, ' +
  'advocacy organizations, fundraisers, and elected officials. Use these tools to inspect ' +
  'organizations, projects, contact lists, analytics, and billing, and to create, test, and ' +
  'schedule compliant political SMS and MMS sends. An API key is required via the ' +
  'POLITICAL_COMMS_API_KEY environment variable (created in the dashboard under Admin > Settings > API and webhooks). ' +
  'Each resource has one read tool (read_*) and, where it can change, one write tool (write_*). A read tool ' +
  'lists, reads one record when id is given, and offers more through view. A write tool takes a required ' +
  'action and only the fields that action lists. Every write needs confirm: true, which you set only after ' +
  'the user confirmed that exact action; call it without confirm to get the text to show the user, with ' +
  'the cost estimate when the API has one. Actions that charge say so. ' +
  'Rate limit per key: 600 requests/minute, bursts up to 600, refilling 10 per second. ' +
  'Email writes need the email entitlement on the organization and return ' +
  '403 ENTITLEMENT_REQUIRED without it; email reads are open. ' +
  'There is no inbound email or inbox surface. ' +
  'search_docs and get_doc read the public documentation and need no API key.';

// JSON Schema fragments reused across tools.
/** Cap on CSV text returned to the model in one tool result. */
const DOWNLOAD_MAX_CHARS = 100_000;

const idParam = { type: 'string', description: 'Resource ID' } as const;
const orgFilter = { type: 'string', description: 'Filter to a specific descendant organization' } as const;
const brandFilter = { type: 'string', description: 'Filter to a specific brand' } as const;
const campaignFilter = { type: 'string', description: 'Filter to a specific campaign' } as const;
const startDateParam = { type: 'string', description: 'Start date in YYYY-MM-DD format' } as const;
const endDateParam = { type: 'string', description: 'End date in YYYY-MM-DD format' } as const;
const confirmParam = {
  type: 'boolean',
  description:
    'Must be true to run this write. Set it only after the user has explicitly confirmed. Without it nothing ' +
    'runs, and the answer says what the action does and whether it charges.',
} as const;

const triggerParam = {
  type: 'object',
  description:
    'When a triggered project or campaign adds a recipient. source "api": recipients arrive from ' +
    'write_projects or write_email_campaigns add_recipient, or the inbound hook URL. source "donation": ' +
    'a gift from a connected WinRed or Anedot list (donation.integrations is required). source "event": ' +
    'something that happens in another project or campaign (event.event and event.sources are required). ' +
    'source "tag": a contact was newly tagged with one of tag.tag_ids (manual tags from read_tags); a ' +
    'tagged phone enters a text project, a tagged email address an email campaign, and re-tagging never ' +
    'fires. Each phone number or email address is sent a triggered item at most once. start "immediate" ' +
    '(default) sends after delay_minutes (0-43200); start "next_day" sends the day after the trigger ' +
    'fired at sequence_send_time in the project time zone, with delay_minutes 0.',
  properties: {
    source: { type: 'string', enum: ['api', 'donation', 'event', 'tag'] },
    start: { type: 'string', enum: ['immediate', 'next_day'], description: 'Default immediate' },
    delay_minutes: { type: 'number', minimum: 0, maximum: 43200, description: 'Must be 0 with start next_day' },
    tag: {
      type: 'object',
      description: 'Required when source is tag',
      properties: {
        tag_ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 20, description: 'Manual tag IDs' },
      },
      required: ['tag_ids'],
      additionalProperties: false,
    },
    donation: {
      type: 'object',
      description: 'Required when source is donation',
      properties: {
        integrations: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: {
            type: 'object',
            properties: {
              provider: { type: 'string', enum: ['winred', 'anedot'] },
              id: { type: 'string', description: 'Integration ID' },
            },
            required: ['provider', 'id'],
            additionalProperties: false,
          },
        },
        donor: { type: 'string', enum: ['any', 'first_time', 'returning'], description: 'Default any' },
        gift: { type: 'string', enum: ['any', 'one_time', 'recurring'], description: 'Default any' },
        amount_min: { type: ['number', 'null'], description: 'Dollars, inclusive' },
        amount_max: { type: ['number', 'null'], description: 'Dollars, inclusive' },
        page_names: { type: 'array', items: { type: 'string' } },
        source_codes: { type: 'array', items: { type: 'string' } },
      },
      required: ['integrations'],
      additionalProperties: false,
    },
    event: {
      type: 'object',
      description: 'Required when source is event',
      properties: {
        event: {
          type: 'string',
          enum: ['text_link_click', 'text_reply', 'email_open', 'email_click', 'email_reply'],
        },
        sources: {
          description:
            '"any" (never includes another triggered item) or {ids: [...]}: project IDs for text_* ' +
            'events, email campaign IDs for email_* events',
          anyOf: [
            { type: 'string', enum: ['any'] },
            {
              type: 'object',
              properties: { ids: { type: 'array', items: { type: 'string' } } },
              required: ['ids'],
              additionalProperties: false,
            },
          ],
        },
        link_url: { type: 'string', description: 'email_click only' },
      },
      required: ['event', 'sources'],
      additionalProperties: false,
    },
  },
  required: ['source'],
  additionalProperties: false,
} as const;

const scheduleTimezoneParam = {
  type: 'string',
  enum: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],
} as const;

const audienceParam = {
  type: 'string',
  enum: ['current_and_new', 'new_only'],
  description:
    'Tag triggers only, required on the first start: current_and_new also sends to everyone carrying the ' +
    'tag now, new_only only to contacts tagged from now on. Ask the user which; refused for anything else.',
} as const;

const followUpsParam = {
  type: 'object',
  description:
    'Up to 9 follow-up texts after the first message (broadcast or triggered projects; a survey refuses ' +
    'them). Each step waits {unit: "days", amount: 1-365}, sent at sequence_send_time in ' +
    'scheduled_timezone (both then required), or {unit: "hours", amount: 1-72}; quiet hours only move a ' +
    'step later. A person stops getting them on a reply (stop_on_reply), a tracked-link click ' +
    '(stop_on_click), or an opt-out (always); at least one of the two flags must be true. A person whose ' +
    'first message failed gets none. Each follow-up is charged when it sends. Locked once the project starts.',
  properties: {
    steps: {
      type: 'array',
      minItems: 1,
      maxItems: 9,
      items: {
        type: 'object',
        properties: {
          message_text: { type: 'string' },
          media_ids: { type: 'array', items: { type: 'string' }, maxItems: 10, description: 'MMS projects only' },
          wait: {
            type: 'object',
            properties: {
              unit: { type: 'string', enum: ['days', 'hours'] },
              amount: { type: 'number', minimum: 1, maximum: 365, description: 'Days 1-365, hours 1-72' },
            },
            required: ['unit', 'amount'],
            additionalProperties: false,
          },
        },
        required: ['message_text', 'wait'],
        additionalProperties: false,
      },
    },
    stop_on_reply: { type: 'boolean' },
    stop_on_click: { type: 'boolean' },
  },
  required: ['steps', 'stop_on_reply', 'stop_on_click'],
  additionalProperties: false,
} as const;

const sequenceNumber = { type: 'integer', minimum: 1, maximum: 32 } as const;

const questionsParam = {
  type: 'array',
  minItems: 2,
  maxItems: 32,
  description:
    'Survey projects only, and required for them: the full question flow, sequence 1..N with no gaps, ' +
    'sequence 1 the intro. intro opens the survey; multiple_choice takes 2-9 response_options (the digit ' +
    'a recipient texts, 1-9, and a label); open_ended takes none; outro closes and expects no reply. Only ' +
    'recipients who reply move on. next_sequence (per option) and no_match_sequence (a reply matching no ' +
    'option) branch to a LATER question; omit them to go to sequence + 1. question_text is at most 10 SMS ' +
    'parts (1,500 characters on mms) and takes merge tags; options are never appended to it, so write ' +
    'them into the text ("Reply 1 for Yes, 2 for No").',
  items: {
    type: 'object',
    properties: {
      sequence: sequenceNumber,
      question_type: { type: 'string', enum: ['intro', 'multiple_choice', 'open_ended', 'outro'] },
      question_text: { type: 'string', minLength: 1, maxLength: 1600 },
      message_type: { type: 'string', enum: ['sms', 'mms'], description: 'Defaults to sms; mms needs media_ids' },
      media_ids: { type: 'array', items: { type: 'string' }, maxItems: 10, description: 'mms questions only' },
      response_options: {
        type: 'array',
        minItems: 2,
        maxItems: 9,
        items: {
          type: 'object',
          properties: {
            value: { type: 'integer', minimum: 1, maximum: 9 },
            label: { type: 'string', minLength: 1, maxLength: 200 },
            next_sequence: sequenceNumber,
          },
          required: ['value', 'label'],
          additionalProperties: false,
        },
      },
      no_match_sequence: sequenceNumber,
      is_required: { type: 'boolean', description: 'Defaults to true' },
    },
    required: ['sequence', 'question_type', 'question_text'],
    additionalProperties: false,
  },
} as const;

const TAG_TRIGGER_WARNING =
  'Tagging a contact into a tag that has live triggers MESSAGES that contact: it enters every started ' +
  'triggered project or campaign listening for the tag (each person at most once). Call read_tags first ' +
  'and read the tag\'s live_triggers. When live_triggers is empty, fire_triggers changes nothing. When it ' +
  'is not, decide fire_triggers deliberately; before sending fire_triggers: true for a contact list or an ' +
  'import, tell the user which live triggers will message those contacts and get their explicit yes, and ' +
  'only then pass confirm: true.';

const LIST_NOT_READY_RULE =
  'A 409 `LIST_ANALYSIS_IN_PROGRESS` means a contact list is still being analyzed; wait until ' +
  'read_contact_lists shows `analysis.status` `complete`, then retry. A 409 `LIST_ARCHIVED` names a list ' +
  'whose contacts were removed 12 months after upload; choose another list.';

const LINK_RULE =
  'Text with a public link shortener (such as bit.ly) or a link to a numeric IP address is refused with 400.';

const orgDefault = { type: 'string', description: 'Organization. Defaults to the key owner.' } as const;

const recipientFields = {
  type: 'object',
  description:
    'Optional merge-tag values for this recipient (up to 50 keys, scalar values). They are stored on ' +
    'the recipient and appear in reports, exports, and webhook contact.custom_fields.',
  additionalProperties: { type: ['string', 'number', 'boolean'] },
} as const;

const occurrenceIdParam = {
  type: 'string',
  maxLength: 128,
  description: 'Your id for the event, so a retry of the same event is a no-op',
} as const;

const TAG_CONSENT_RULE =
  'A tagged contact is only sent to through a list row the sender can use: a tagged phone must be on ' +
  'a live contact list this project can send to (unscoped, or scoped to its own brand, toll-free ' +
  'number, or short code), and a tagged email address must be subscribed on a list the sending domain ' +
  'can use. Tags never reach a contact who is on no such list. Opt-outs and unsubscribes always apply.';

const tagIdsParam = (description: string) =>
  ({ type: 'array', items: { type: 'string' }, maxItems: 50, description }) as const;

const SKIP_DAYS = [
  'new_years_day', 'easter_sunday', 'memorial_day', 'independence_day', 'labor_day', 'thanksgiving', 'christmas_eve',
  'christmas_day', 'new_years_eve', 'mlk_day', 'presidents_day', 'juneteenth', 'columbus_day', 'veterans_day',
  'black_friday', 'cyber_monday', 'day_before_thanksgiving', 'super_bowl_sunday', 'mothers_day', 'fathers_day',
  'halloween',
] satisfies SkipDay[];

const limitParam = {
  type: 'number',
  description: 'Rows per page, 1-200. Defaults to 50.',
} as const;

const cursorParam = {
  type: 'string',
  description:
    'Opaque cursor from the previous page next_cursor. Page until next_cursor is null; never parse a cursor.',
} as const;

const searchParam = {
  type: 'string',
  description: 'Case-insensitive substring match.',
} as const;

function textResult(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] };
}

function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}

function recoveryHint(err: PoliticalCommsError): string {
  if (err.statusCode === 429) {
    return (
      'The API allows 600 requests per minute per key (bursts up to 600, refilling 10 per second). ' +
      'Wait until the time in the X-RateLimit-Reset header (Unix seconds) before retrying; ' +
      'the SDK already waited through its retry budget.'
    );
  }
  if (err.statusCode === 401) {
    return (
      'The API key is missing or invalid. A human must create a key in the Political Comms ' +
      'dashboard (Admin > Settings > API and webhooks) and set it as the POLITICAL_COMMS_API_KEY environment variable ' +
      'for this MCP server.'
    );
  }
  if (err.code === 'ONBOARDING_INCOMPLETE') {
    return (
      'The organization has not finished required account setup (business profile or funding) ' +
      'within its 14-day grace window, so this create is blocked. A human must finish setup at ' +
      'the dashboard onboardingUrl in the error details before retrying.'
    );
  }
  if (err.code === 'ENTITLEMENT_REQUIRED') {
    return (
      'The organization is not entitled to this feature (see the entitlement key in the error ' +
      'details). This requires enablement by Political Comms; a human must contact support before ' +
      'retrying.'
    );
  }
  if (err.code === 'SENDING_PAUSED') {
    return (
      'Sending is paused for this organization or platform-wide (see scope in the error details), ' +
      'set by Political Comms. A human must confirm sending is resumed before retrying.'
    );
  }
  if (err.statusCode === 403) {
    return 'The API key does not have access to this resource or organization.';
  }
  if (err.statusCode === 404) {
    return 'The resource was not found. Verify the ID by listing that resource with its read tool.';
  }
  if (err.code === 'NETWORK_ERROR') {
    return 'The API could not be reached. Check network connectivity and try again.';
  }
  return 'See https://politicalcomms.com/errors.md for error code documentation.';
}

type Args = Record<string, unknown>;
type RecipientFields = Record<string, string | number | boolean>;

function s(args: Args, key: string): string {
  return String(args[key]);
}

function opt(args: Args, key: string): string | undefined {
  return args[key] === undefined ? undefined : String(args[key]);
}

/** Numeric optional arg. `limit` must stay a number: the SDK sends it as a query value. */
function optNum(args: Args, key: string): number | undefined {
  return args[key] === undefined ? undefined : Number(args[key]);
}

/** A survey's body and a message's are each strict in the API; naming the field here beats its 400. */
const MESSAGE_ONLY_ARGS = [
  'protocol', 'message_text', 'media_ids', 'opt_out_footer_enabled', 'follow_ups', 'trigger', 'brand_id',
  'toll_free_verification_id', 'scheduled_timezone', 'sequence_send_time', 'variants', 'ai_responses_enabled',
  'ai_auto_send', 'ai_reply_limit', 'ai_disclosure_enabled', 'goal', 'additional_context',
];
const SURVEY_ONLY_ARGS = ['questions', 'ai_survey_analysis_enabled'];
const AI_AND_VARIANT_ARGS = [
  'variants', 'ai_responses_enabled', 'ai_auto_send', 'ai_reply_limit', 'ai_disclosure_enabled', 'goal',
  'additional_context',
];

function refuseArgs(args: Args, keys: string[], why: string): void {
  const sent = keys.filter((key) => args[key] !== undefined);
  if (sent.length > 0) throw new Error(`${why}: remove ${sent.join(', ')}.`);
}

function createSurveyRequest(args: Args): CreateSurveyProjectRequest {
  refuseArgs(args, MESSAGE_ONLY_ARGS, 'A survey sends questions, not a message');
  if (!Array.isArray(args.questions) || args.campaign_id === undefined) {
    throw new Error('A survey needs questions and campaign_id.');
  }
  return {
    type: 'survey',
    organization_id: s(args, 'organization_id'),
    campaign_id: s(args, 'campaign_id'),
    name: s(args, 'name'),
    channel: opt(args, 'channel') as '10dlc' | 'toll-free' | undefined,
    phone_number_ids: (args.phone_number_ids as string[]) ?? [],
    contact_list_ids: args.contact_list_ids as string[] | undefined,
    suppression_list_ids: args.suppression_list_ids as string[] | undefined,
    tag_ids: args.tag_ids as string[] | undefined,
    require_tag_ids: args.require_tag_ids as string[] | undefined,
    suppression_tag_ids: args.suppression_tag_ids as string[] | undefined,
    questions: args.questions as SurveyQuestionInput[],
    link_tracking_enabled: args.link_tracking_enabled as boolean | undefined,
    link_tracking_links: args.link_tracking_links as TrackedLink[] | undefined,
    link_tracking_destination_url: opt(args, 'link_tracking_destination_url'),
    link_tracking_domain_id: opt(args, 'link_tracking_domain_id'),
    link_tracking_param_field: opt(args, 'link_tracking_param_field'),
    link_tracking_fallback_url: opt(args, 'link_tracking_fallback_url'),
    ai_survey_analysis_enabled: args.ai_survey_analysis_enabled as boolean | undefined,
    skip_days: args.skip_days as SkipDay[] | undefined,
  };
}

function createProjectRequest(args: Args): CreateProjectRequest {
  if (args.type === 'survey') return createSurveyRequest(args);
  refuseArgs(args, SURVEY_ONLY_ARGS, 'Only a survey takes questions; pass type "survey"');
  const variants = args.variants as ProjectVariantInput[] | undefined;
  if (args.type === 'triggered') refuseArgs(args, AI_AND_VARIANT_ARGS, 'Only a broadcast takes these');
  if (!variants && (args.protocol === undefined || args.message_text === undefined)) {
    throw new Error('A broadcast needs protocol and message_text, or variants; a triggered project protocol and message_text.');
  }
  const base = {
    organization_id: s(args, 'organization_id'),
    channel: opt(args, 'channel') as '10dlc' | 'toll-free' | undefined,
    brand_id: opt(args, 'brand_id'),
    campaign_id: opt(args, 'campaign_id'),
    toll_free_verification_id: opt(args, 'toll_free_verification_id'),
    phone_number_ids: (args.phone_number_ids as string[]) ?? [],
    name: s(args, 'name'),
    protocol: opt(args, 'protocol') as 'sms' | 'mms',
    media_ids: args.media_ids as string[] | undefined,
    message_text: opt(args, 'message_text') as string,
    link_tracking_enabled: args.link_tracking_enabled as boolean | undefined,
    link_tracking_links: args.link_tracking_links as TrackedLink[] | undefined,
    link_tracking_destination_url: opt(args, 'link_tracking_destination_url'),
    link_tracking_domain_id: opt(args, 'link_tracking_domain_id'),
    link_tracking_param_field: opt(args, 'link_tracking_param_field'),
    link_tracking_fallback_url: opt(args, 'link_tracking_fallback_url'),
    opt_out_footer_enabled: args.opt_out_footer_enabled as boolean | undefined,
    follow_ups: args.follow_ups as ProjectFollowUps | undefined,
    scheduled_timezone: opt(args, 'scheduled_timezone') as ScheduleTimezone | undefined,
    sequence_send_time: opt(args, 'sequence_send_time'),
    skip_days: args.skip_days as SkipDay[] | undefined,
  };
  if (args.type === 'triggered') {
    return { ...base, type: 'triggered', trigger: args.trigger as Trigger };
  }
  // Omitted stays omitted: the API refuses an empty contact_list_ids, and a
  // project may name only tags.
  return {
    ...base,
    type: opt(args, 'type') as 'broadcast' | undefined,
    variants,
    ai_responses_enabled: args.ai_responses_enabled as boolean | undefined,
    ai_auto_send: args.ai_auto_send as boolean | undefined,
    ai_reply_limit: optNum(args, 'ai_reply_limit'),
    ai_disclosure_enabled: args.ai_disclosure_enabled as boolean | undefined,
    goal: opt(args, 'goal'),
    additional_context: opt(args, 'additional_context'),
    contact_list_ids: args.contact_list_ids as string[] | undefined,
    suppression_list_ids: args.suppression_list_ids as string[] | undefined,
    tag_ids: args.tag_ids as string[] | undefined,
    require_tag_ids: args.require_tag_ids as string[] | undefined,
    suppression_tag_ids: args.suppression_tag_ids as string[] | undefined,
  };
}

function createTagRequest(args: Args): CreateTagRequest {
  const organization_id = opt(args, 'organization_id');
  if ((args.name === undefined) === (args.activity_event === undefined)) {
    throw new Error('write_tags create takes exactly one of name or activity_event.');
  }
  if (args.name !== undefined) {
    refuseArgs(args, ['within_days'], 'Only an activity tag has a window');
    return { name: s(args, 'name'), organization_id };
  }
  return {
    activity_event: s(args, 'activity_event') as TagActivityEvent,
    within_days: optNum(args, 'within_days'),
    organization_id,
  };
}

function tagContactsRequest(args: Args): AddTagContactsRequest {
  const source: TagContactsRequest =
    args.contact_list_id === undefined
      ? { identifiers: args.identifiers as string[] }
      : { contact_list_id: s(args, 'contact_list_id') };
  return args.fire_triggers === undefined ? source : { ...source, fire_triggers: args.fire_triggers === true };
}

/** A tag id addresses one tag; a name finds or creates one, so exactly one must be given. */
async function addTagContacts(client: PoliticalCommsClient, args: Args) {
  if ((args.id === undefined) === (args.name === undefined)) {
    throw new Error('write_tags add_contacts takes exactly one of id or name.');
  }
  if ((args.identifiers === undefined) === (args.contact_list_id === undefined)) {
    throw new Error('write_tags add_contacts takes exactly one of identifiers or contact_list_id.');
  }
  const source = tagContactsRequest(args);
  if (args.id !== undefined) return client.addTagContacts(s(args, 'id'), source);
  return client.tagContacts({ ...source, name: s(args, 'name'), organization_id: opt(args, 'organization_id') });
}

function importListRequest(args: Args): ImportContactListRequest {
  return {
    source_url: s(args, 'source_url'),
    list_name: s(args, 'list_name'),
    organization_id: opt(args, 'organization_id'),
    brand_id: opt(args, 'brand_id'),
    purpose: opt(args, 'purpose') as ContactListImportPurpose | undefined,
    phone_column: opt(args, 'phone_column'),
    email_column: opt(args, 'email_column'),
    merge_tags: args.merge_tags as MergeTagMapping | undefined,
    ...(args.consent_source === undefined
      ? {}
      : {
          consent: {
            source: s(args, 'consent_source') as ContactListConsentSource,
            ...(args.consent_note === undefined ? {} : { note: s(args, 'consent_note') }),
          },
        }),
    email_domain_id: opt(args, 'email_domain_id'),
    ...(args.acquired === undefined ? {} : { acquired: args.acquired === true }),
    tag_ids: args.tag_ids as string[] | undefined,
    tag_names: args.tag_names as string[] | undefined,
    tags_column: opt(args, 'tags_column'),
    ...(args.fire_triggers === undefined ? {} : { fire_triggers: args.fire_triggers === true }),
  };
}

/** What the API estimated when the project was last saved; follow-ups are already in it. */
async function projectEstimate(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  const { data } = await client.getProject(s(args, 'id'));
  if (!data?.estimated_cost_cents) return undefined;
  const dollars = (data.estimated_cost_cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const recipients = data.total_recipients ? ` (${data.total_recipients.toLocaleString('en-US')} recipients)` : '';
  return `The API estimates ${dollars} for the whole project${recipients}, as of when it was last saved. Tell the user that amount.`;
}

/** One view of a read tool, or one action of a write tool, with its own input contract. */
interface Mode {
  /** One line for the tool description, which some clients cut at 2 KB. */
  summary: string;
  /** Rules and error codes an assistant needs, carried by the `view` or `action` parameter. */
  details?: string;
  /** What this action charges for. Shown in the tool description and when confirm is missing. */
  charges?: string;
  /** The cost estimate the API holds for this action, or undefined when it holds none. */
  estimate?: (client: PoliticalCommsClient, args: Args) => Promise<string | undefined>;
  input?: Record<string, object>;
  required?: string[];
  /** The API answer; a string is returned as plain text. */
  run: (client: PoliticalCommsClient, args: Args) => Promise<unknown>;
}

/**
 * One tool. A read tool has views: `detail` is the default when `id` is given, else `list`. A write
 * tool has actions and always needs confirm: true. A new API resource is one or two entries here.
 */
interface Resource {
  name: string;
  title: string;
  about: string;
  write?: { destructive: boolean };
  modes: Record<string, Mode>;
}

const RESOURCES: Resource[] = [
  {
    name: 'read_organizations',
    title: 'Read Organizations',
    about: 'Organizations visible to the API key. Also useful as a credential check.',
    modes: {
      list: {
        summary: 'Every organization, with status and parent organization.',
        run: (client) => client.listOrganizations(),
      },
      hierarchy: {
        summary: 'The full organization tree, with nested child organizations and their brands.',
        input: { organization_id: orgFilter },
        run: (client, args) => client.getHierarchy({ organizationId: opt(args, 'organization_id') }),
      },
    },
  },
  {
    name: 'read_campaigns',
    title: 'Read 10DLC Campaigns',
    about: '10DLC campaigns (the carrier registration a text project sends under).',
    modes: {
      throughput: {
        summary: "The campaign brand's T-Mobile daily cap, how much is used today, and its AT&T per-minute rates.",
        details:
          'The day is the Pacific day. AT&T has SMS and MMS rates (SMS counted in message parts, so a two-part ' +
          'text counts twice). The lanes are independent: `t_mobile` is null when the brand has no T-Mobile ' +
          'daily limit on file, `att` is null only when the campaign has no AT&T rate on file, and ' +
          '`carrier_metered` is true if either applies (political brands with an AT&T rate return true with ' +
          '`t_mobile` null). Both null means neither applies. Nulls inside mean not known right now, never zero.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getCampaignThroughput(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_contact_lists',
    title: 'Read Contact Lists',
    about: 'Contact lists: the phones and email addresses a send reaches.',
    modes: {
      list: {
        summary: 'Lists, each with its channels (text, email).',
        input: {
          organization_id: orgFilter,
          brand_id: brandFilter,
          channel: {
            type: 'string',
            enum: ['text', 'email', 'all'],
            description: 'text (the default) lists the lists that hold phone numbers, email the ones that hold addresses, all both.',
          },
        },
        run: (client, args) =>
          client.listContactLists({
            organization_id: opt(args, 'organization_id'),
            brand_id: opt(args, 'brand_id'),
            channel: opt(args, 'channel') as ListContactListsQuery['channel'],
          }),
      },
      detail: {
        summary: 'One list: merge tags, import progress, email side status and counts, and analysis results.',
        details:
          'import is the phone side and email the email side. When import.status or email.status is failed, ' +
          "that side's error ({ code, message }, null otherwise) says why; the message is safe to show the user.",
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getContactList(s(args, 'id')),
      },
      download: {
        summary: 'One list as CSV text.',
        details:
          '`type` is `original` (phone number, original row, custom fields) or `analyzed` (adds phone type, ' +
          'carrier, mobile, opted-out, city, state; a 409 `ANALYSIS_NOT_COMPLETE` until the detail view shows ' +
          `\`analysis.status\` \`complete\`). Output is truncated at ${DOWNLOAD_MAX_CHARS.toLocaleString('en-US')} ` +
          'characters with a note; for a full file use the `downloads` URLs from the detail view with your API key.',
        input: {
          id: idParam,
          type: { type: 'string', enum: ['original', 'analyzed'], description: 'Which file to download.' },
        },
        required: ['id', 'type'],
        run: async (client, args) => {
          const csv = await client.downloadContactList(s(args, 'id'), s(args, 'type') as 'original' | 'analyzed');
          return csv.length > DOWNLOAD_MAX_CHARS
            ? `${csv.slice(0, DOWNLOAD_MAX_CHARS)}\n[truncated: showing the first ${DOWNLOAD_MAX_CHARS} of ${csv.length} characters; fetch the full file from the downloads URL on read_contact_lists view detail]`
            : csv;
        },
      },
    },
  },
  {
    name: 'write_contact_lists',
    title: 'Write Contact Lists',
    about: 'Bring contacts in. This changes who a project or email campaign reaches.',
    write: { destructive: false },
    modes: {
      import: {
        summary: 'Import a CSV as a new list of phones, emails, or both, or as a do-not-contact file.',
        charges:
          'The import itself sends nothing, but with fire_triggers: true every contact entered into a live ' +
          'trigger is sent a charged message.',
        details:
          'The server fetches source_url over https (50 MB cap). Name phone_column, email_column, or both; ' +
          'there is no automatic email column detection. consent_source is optional and allowed only for an ' +
          'audience list with an email column. With merge_tags, phones map only the named columns while emails ' +
          'also map every remaining column. purpose do_not_contact turns phones into an opt-out list and emails ' +
          'into unsubscribes, and returns no list_id. An audience import can tag every contact with tag_ids or ' +
          'tag_names, or per row with tags_column. ' + TAG_TRIGGER_WARNING + ' fire_triggers defaults to false ' +
          'here. Poll read_contact_lists with the list id: import is the phone side and email.status is the ' +
          'email side.',
        input: {
          source_url: { type: 'string', description: 'https URL of the CSV file.' },
          list_name: { type: 'string', description: 'Name for the new list, 1-255 characters.' },
          organization_id: { type: 'string', description: 'Target organization. Defaults to the key owner.' },
          brand_id: { type: 'string', description: 'Scope the list to this brand.' },
          purpose: {
            type: 'string',
            enum: ['audience', 'do_not_contact'],
            description: 'audience (the default) makes a list you can send to; do_not_contact makes opt-outs and unsubscribes.',
          },
          phone_column: { type: 'string', description: 'CSV column that holds the phone number.' },
          email_column: { type: 'string', description: 'CSV column that holds the email address.' },
          merge_tags: {
            type: 'object',
            description:
              'Maps CSV columns to merge fields: first_name, last_name, address, address_line_2, city, ' +
              'state, zip (each a CSV column name), and custom_fields [{ csv_column, merge_tag }]. Omit ' +
              'it and every other column gets a merge tag automatically; with it, emails still map every remaining column by default name.',
          },
          consent_source: {
            type: 'string',
            description:
              'How the people in this file agreed to hear from you. Optional; allowed only for an audience list with an email column, refused otherwise.',
            enum: ['donation_form', 'petition', 'signup_form', 'event', 'purchased', 'rented', 'other'],
          },
          consent_note: { type: 'string', description: 'Optional detail about the consent, up to 1000 characters.' },
          email_domain_id: {
            type: 'string',
            description: 'Scope the emails to one sending domain. Omit for the whole organization.',
          },
          acquired: { type: 'boolean', description: 'Optional, default false. The emails were purchased or rented; the list is sent more gradually.' },
          tag_ids: {
            type: 'array',
            items: { type: 'string' },
            maxItems: 20,
            description: 'Audience imports only. Manual tag IDs put on every imported phone and email.',
          },
          tag_names: {
            type: 'array',
            items: { type: 'string' },
            maxItems: 20,
            description: 'Audience imports only. Tag names put on every imported contact; missing tags are created.',
          },
          tags_column: {
            type: 'string',
            description:
              'Audience imports only. A CSV header whose cells hold tag names separated by commas, semicolons, or pipes. ' +
              'New tags are created; more than 100 new tags fails the import.',
          },
          fire_triggers: {
            type: 'boolean',
            description:
              'Default false. True enters the contacts this import newly tags into those tags\' live_triggers, ' +
              'which messages them. Ask the user before passing true.',
          },
        },
        required: ['source_url', 'list_name'],
        run: (client, args) => client.importContactList(importListRequest(args)),
      },
    },
  },
  {
    name: 'read_tags',
    title: 'Read Tags',
    about: 'Contact tags of one organization. A tag labels a phone number or email address.',
    modes: {
      list: {
        summary:
          'Every tag, sorted by name. kind manual: members are added with write_tags add_contacts (member_count ' +
          'is capped at 10000, see member_count_capped). kind activity: applies by itself while true ' +
          '(activity_event donated, clicked, responded, or sent, within the last within_days days or ever) and ' +
          'has no member_count. Use the ids in a project\'s tag_ids, require_tag_ids, and suppression_tag_ids, or ' +
          'in a tag trigger. live_triggers lists the started triggered projects (channel text) and email ' +
          'campaigns (channel email) listening for the tag: tagging contacts into such a tag messages them, so ' +
          'read it before write_tags add_contacts or an import that tags.',
        input: { organization_id: orgDefault },
        run: (client, args) => client.listTags({ organization_id: opt(args, 'organization_id') }),
      },
    },
  },
  {
    name: 'write_tags',
    title: 'Write Tags',
    about: 'Create and rename contact tags, and put a manual tag on contacts.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Create a manual tag by name, or an activity tag by activity_event (exactly one of the two). Tags nobody.',
        details:
          'Creating an activity tag that already exists returns it. A 409 TAG_NAME_TAKEN means the ' +
          'organization already has that name (ignoring case). A tag changes a send only once a project uses it.',
        input: {
          name: { type: 'string', description: 'Manual tag name, 1-64 characters. Omit for an activity tag.' },
          activity_event: {
            type: 'string',
            enum: ['donated', 'clicked', 'responded', 'sent'],
            description: 'Activity tag event. Omit for a manual tag.',
          },
          within_days: { type: 'number', minimum: 1, maximum: 365, description: 'Activity tags only. Omit for ever.' },
          organization_id: orgDefault,
        },
        run: (client, args) => client.createTag(createTagRequest(args)),
      },
      update: {
        summary: 'Rename a manual tag.',
        details:
          'Activity tags are named by their rule (400 TAG_NOT_MANUAL). A 409 TAG_NAME_TAKEN means the ' +
          'organization already has that name.',
        input: { id: idParam, name: { type: 'string', description: 'New name, 1-64 characters.' } },
        required: ['id', 'name'],
        run: (client, args) => client.renameTag(s(args, 'id'), { name: s(args, 'name') }),
      },
      add_contacts: {
        summary:
          'Put a manual tag on contacts: exactly one of id or name, and exactly one of identifiers or ' +
          'contact_list_id. MESSAGES them when the tag has live_triggers and fire_triggers is on.',
        charges: 'Tagging is free, but every contact entered into a live trigger is sent a charged message.',
        details:
          'A name is matched ignoring case, and when the organization has no tag with that name this call ' +
          'CREATES it: call read_tags first and pass a name exactly as listed, so a variant spelling does not ' +
          'create a near-duplicate tag. The result then carries the tag (use tag.id in a project) and created: ' +
          'true means this call made a new tag; if you did not intend that, tell the user. Contacts are ' +
          'identifiers (up to 10000 US phone numbers in any common format or email addresses) or ' +
          'contact_list_id (every active phone and subscribed address on that list). identifiers return added ' +
          'and invalid counts. contact_list_id runs in the background: the result is queued: true and a job_id, ' +
          'with no counts (there is no job status tool). Tell the user the tagging is in progress, never that ' +
          "zero were added; the outcome shows as the tag's member_count in read_tags once the job finishes. " +
          'This changes who a project using the tag reaches. ' + TAG_CONSENT_RULE + ' ' + TAG_TRIGGER_WARNING +
          ' fire_triggers defaults to true for identifiers and false for contact_list_id; with live triggers ' +
          'the result carries triggers.entered. A 409 TAG_BUSY means an import is writing the same contacts; ' +
          'retry in about a minute.',
        input: {
          id: { type: 'string', description: 'Tag ID (from read_tags). Omit when name is set.' },
          name: {
            type: 'string',
            description:
              'Tag name, 1-64 characters, instead of id. Creates the tag when none has this name (ignoring case).',
          },
          organization_id: {
            type: 'string',
            description: 'With name only: the organization whose tag to use. Defaults to the key owner.',
          },
          identifiers: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 10000,
            description: 'Phone numbers or email addresses. Omit when contact_list_id is set.',
          },
          contact_list_id: { type: 'string', description: 'Tag everyone on this list. Omit when identifiers is set.' },
          fire_triggers: {
            type: 'boolean',
            description:
              'Whether newly tagged contacts enter the tag\'s live_triggers (which messages them). Default true ' +
              'for identifiers, false for contact_list_id. Ask the user before passing true with contact_list_id.',
          },
        },
        run: addTagContacts,
      },
    },
  },
  {
    name: 'read_projects',
    title: 'Read Projects',
    about: 'Messaging projects. A project is one composed send: message text, sending numbers, and contact lists.',
    modes: {
      list: {
        summary: 'Projects, optionally for one organization, brand, or campaign.',
        input: { organization_id: orgFilter, brand_id: brandFilter, campaign_id: campaignFilter },
        run: (client, args) =>
          client.listProjects({
            organization_id: opt(args, 'organization_id'),
            brand_id: opt(args, 'brand_id'),
            campaign_id: opt(args, 'campaign_id'),
          }),
      },
      detail: {
        summary:
          'One project with its full configuration: status, channel, message, numbers, lists, links, schedule, ' +
          'total_recipients, and estimated_cost_cents.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getProject(s(args, 'id')),
      },
      stats: {
        summary: 'Delivery, replies, opt outs, clicks, rates, and cost for one project.',
        details:
          'Also carries a `test` object with test-send activity tracked separately from the production ' +
          'metrics, and `cost_breakdown`: messages, segments, and cost per product (outbound and inbound SMS ' +
          'and MMS), summing to the project total, with `replies` on an outbound entry for the part that is the ' +
          'automatic STOP, START, and HELP replies (included in the entry, or null). `benchmark` (null unless ' +
          'the project is completed and enough organizations have similar sends) gives typical `delivery_rate` ' +
          "and `opt_out_rate` percentages for similar sends and whether this project's `response` and `click` " +
          'were "higher than", "about the same as", or "lower than" typical. `reply_topics` (null until a reply ' +
          'is labeled) counts how people replied: `reactions` and `issues`. `tags` (null when the project uses ' +
          'no tags) gives per-tag audience, sent, delivered and failed counts.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getProjectStats(s(args, 'id')),
      },
      survey_results: {
        summary: 'Topline results of one survey project, per question, with completion and dropoff rates.',
        details:
          'Option counts and percentages plus the unmatched or open-ended "other" bucket. Any project that is ' +
          'not a survey returns a 409 NOT_A_SURVEY error.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getProjectSurveyResults(s(args, 'id')),
      },
      throughput: {
        summary: 'How carrier limits affect one project, before or during a send.',
        details:
          'Recipients on T-Mobile and AT&T, the brand T-Mobile daily cap (counted in message parts, like AT&T; ' +
          '`will_pause` is always false and `estimated_send_days` is always 1, kept for compatibility), and ' +
          'AT&T minutes (`att.tpm` is in message parts per minute; the estimate is the minutes AT&T needs for ' +
          'what the campaign already has waiting plus the AT&T recipients in this project, accounting for the ' +
          'parts in the project text). A political brand with an AT&T rate returns `carrier_metered: true` with ' +
          '`t_mobile` null. Nulls mean not known right now, never zero. Results are cached up to 60 seconds; a ' +
          'timed-out estimate returns 503 `CARRIER_ESTIMATE_TIMEOUT` (retry later). Past the cap, other ' +
          'carriers are never slowed, T-Mobile plus unknown-carrier recipients send at a reduced rate, and only ' +
          'a carrier rejection pauses a project; analyzing the list first means only T-Mobile is affected. A ' +
          'project paused with `pause_reason` `brand_daily_cap` resumes with write_projects schedule (it ' +
          'accepts paused projects): schedule it for the next day during sending hours (8 AM to 10 PM in the ' +
          'time zone of most recipients, or 8 AM Eastern to 10 PM Pacific when no zone holds a majority) with a ' +
          'morning `scheduled_at`, or for now to try T-Mobile again at the reduced rate (it pauses again if ' +
          'T-Mobile is still rejecting; rejected messages are still billed). Never resume at midnight. ' +
          '`quiet_hours` pauses (at the window close: 10 PM in the time zone of most recipients, or 10 PM ' +
          'Pacific when no zone holds a majority) need a manual restart once the window opens.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getProjectThroughput(s(args, 'id')),
      },
      recipients: {
        summary: 'Who one project sent to, newest first, one page at a time.',
        details:
          'Phone number, name, `status` (pending, sent, delivered, failed), `failure_reason`, whether they ' +
          'replied or clicked, and the tags they were reached through. Page until `next_cursor` is null.',
        input: {
          id: idParam,
          limit: limitParam,
          cursor: cursorParam,
          status: { type: 'string', enum: ['delivered', 'sent', 'failed'] },
          search: { type: 'string', description: 'A phone prefix of 3 or more digits.' },
          tag_id: { type: 'string', description: 'Only recipients reached through or filtered by this tag.' },
        },
        required: ['id'],
        run: (client, args) =>
          client.listProjectRecipients(s(args, 'id'), {
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
            status: opt(args, 'status') as 'delivered' | 'sent' | 'failed' | undefined,
            search: opt(args, 'search'),
            tag_id: opt(args, 'tag_id'),
          }),
      },
      report: {
        summary: 'What people replied (reactions and issues) and the figures of each A/B test version.',
        input: {
          id: idParam,
          sections: { type: 'string', description: 'Comma-separated: insights, variants. Defaults to both.' },
        },
        required: ['id'],
        run: (client, args) => client.getProjectReport(s(args, 'id'), { sections: opt(args, 'sections') }),
      },
      send_check: {
        summary: 'Advisory warnings and a send-time hint before one project sends. They never block a send.',
        details:
          '`warnings` each carry `code`, `severity` (high, medium, low), `message`, and `fix` (public link ' +
          'shortener, opt-out missing, brand name missing, restricted terms, spam styling, unicode characters, ' +
          'link domain unhealthy or new, list not analyzed; new codes may appear); `send_time_hint` (or null) ' +
          'says when sends like this see fewer opt-outs. Tell the user what they say and let them decide.',
        input: {
          id: idParam,
          at: { type: 'string', description: 'Planned send time, ISO 8601 with offset. Defaults to now.' },
          timezone: { ...scheduleTimezoneParam, description: 'Time zone of the planned send.' },
        },
        required: ['id'],
        run: (client, args) =>
          client.getProjectSendCheck(s(args, 'id'), {
            at: opt(args, 'at'),
            timezone: opt(args, 'timezone') as ScheduleTimezone | undefined,
          }),
      },
    },
  },
  {
    name: 'write_projects',
    title: 'Write Projects',
    about: 'Create, test, send, and stop messaging projects.',
    write: { destructive: true },
    modes: {
      create: {
        summary: 'Create a draft broadcast, survey, or triggered project. Sends and charges nothing by itself.',
        details:
          'A broadcast needs protocol, message_text, and contact_list_ids or tag_ids. ' +
          'For a survey pass type "survey", campaign_id, and questions (an intro, then questions with ' +
          'numbered response options or open answers, then usually an outro) INSTEAD of protocol, ' +
          'message_text, and media_ids; a survey takes contact lists and tags like a broadcast, never ' +
          'follow_ups, brand_id, or opt_out_footer_enabled, and needs campaign_id on every channel. ' +
          'For a triggered project (no contact list; each phone number gets it at most once, when the trigger ' +
          'fires) pass type "triggered" and a trigger instead of contact_list_ids; use start after test. ' +
          'A tag trigger texts a tagged phone on a list the project can use ' +
          "with that row's merge fields, and one on no list with merge-field defaults; opt-outs always apply. " +
          'follow_ups adds up to 9 texts after the first message: a person stops getting them on a reply ' +
          '(stop_on_reply), a tracked-link click (stop_on_click), or an opt-out, and each follow-up is charged ' +
          'when it sends, so tell the user the cost can be up to the first message times the number of steps. ' +
          'For channel=10dlc also pass brand_id and campaign_id; for channel=toll-free pass ' +
          'toll_free_verification_id. Recipients are the union of contact_list_ids and tag_ids (contacts ' +
          'carrying ANY of those tags); require_tag_ids then keeps only contacts carrying ALL of its tags, ' +
          'and suppression_tag_ids leaves out contacts carrying any of its tags. ' + TAG_CONSENT_RULE + ' ' +
          'A project with neither a list nor a tag_ids entry is created as a draft. ' +
          'A broadcast can send variants (an A/B test) in place of message_text. ai_responses_enabled has AI ' +
          'write a reply to each person who texts back (each is charged); replies wait in read_drafts unless ' +
          'ai_auto_send with ai_reply_limit sends them without approval, so turn that on only when the user ' +
          'asks. ' + LINK_RULE + ' ' + LIST_NOT_READY_RULE,
        input: {
          organization_id: { type: 'string', description: 'Owning organization ID' },
          type: {
            type: 'string',
            enum: ['broadcast', 'survey', 'triggered'],
            description:
              'Project type. Defaults to broadcast. Triggered requires trigger and takes no list IDs. Survey ' +
              'requires questions and campaign_id and takes no protocol or message_text.',
          },
          trigger: triggerParam,
          questions: questionsParam,
          ai_survey_analysis_enabled: {
            type: 'boolean',
            description: 'Survey projects only: AI classifies replies no option matches, billed per analyzed reply. Default false.',
          },
          follow_ups: followUpsParam,
          scheduled_timezone: {
            ...scheduleTimezoneParam,
            description:
              'Project time zone. Required with a follow-up that waits days or a next_day trigger start; a ' +
              'broadcast takes it here only for day follow-ups.',
          },
          sequence_send_time: {
            type: 'string',
            description: 'Local time of day, HH:MM, that day follow-ups and a next_day trigger start send at.',
          },
          name: { type: 'string', description: 'Project name' },
          protocol: { type: 'string', enum: ['sms', 'mms'], description: 'Message protocol. Required unless type is survey.' },
          message_text: { type: 'string', description: 'The message body to send. Required unless type is survey or variants is sent.' },
          variants: {
            type: 'array',
            minItems: 2,
            maxItems: 5,
            description: 'Broadcast only. A/B test: the versions of the message, each to its share of the audience.',
            items: {
              type: 'object',
              properties: {
                message_text: { type: 'string' },
                label: { type: 'string', maxLength: 20 },
                media_ids: { type: 'array', items: { type: 'string' }, maxItems: 10 },
                weight_percent: {
                  type: 'integer',
                  minimum: 1,
                  maximum: 99,
                  description: 'On every version adding to 100, or on none',
                },
              },
              required: ['message_text'],
              additionalProperties: false,
            },
          },
          ai_responses_enabled: { type: 'boolean', description: 'Broadcast only. AI writes replies for approval, each charged. Default false.' },
          ai_auto_send: {
            type: 'boolean',
            description: 'Broadcast only. Send AI replies without approval; needs ai_responses_enabled and ai_reply_limit. Default false.',
          },
          ai_reply_limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Most replies sent by itself per conversation' },
          ai_disclosure_enabled: { type: 'boolean', description: 'First AI reply says it is from an automated assistant' },
          goal: { type: 'string', maxLength: 500, description: 'What a reply should move the person toward' },
          additional_context: { type: 'string', maxLength: 2000, description: 'Facts an AI reply may state' },
          phone_number_ids: {
            type: 'array',
            items: { type: 'string' },
            description: 'Sending phone number IDs (1-49)',
          },
          contact_list_ids: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Contact list IDs to send to. Send this, tag_ids, or both, unless type is triggered. Omit rather than send an empty array.',
          },
          tag_ids: tagIdsParam(
            'Tag IDs (from read_tags): also send to contacts carrying ANY of these tags. Each contact must still be on a ' +
              'live list this sender can use. Not for triggered projects.',
          ),
          require_tag_ids: tagIdsParam(
            'Tag IDs: keep only recipients carrying ALL of these tags (narrows the lists and tag_ids, never adds anyone).',
          ),
          suppression_tag_ids: tagIdsParam(
            'Tag IDs: leave out recipients carrying any of these tags for this send. Cannot repeat a tag_ids or require_tag_ids entry.',
          ),
          skip_days: {
            type: 'array',
            items: { type: 'string', enum: SKIP_DAYS },
            maxItems: SKIP_DAYS.length,
            description:
              'Days the project does not send on; empty (the default) is off. Use it when a send could land on a ' +
              'holiday or a busy day such as Black Friday. What is due goes on the next day that is not skipped. ' +
              'Election Day is never on the list.',
          },
          channel: {
            type: 'string',
            enum: ['10dlc', 'toll-free'],
            description: 'Messaging channel. Defaults to 10dlc.',
          },
          brand_id: { type: 'string', description: 'Required when channel=10dlc; never on a survey' },
          campaign_id: { type: 'string', description: 'Required when channel=10dlc, and always for a survey' },
          toll_free_verification_id: { type: 'string', description: 'Required when channel=toll-free' },
          suppression_list_ids: {
            type: 'array',
            items: { type: 'string' },
            description: 'Contact list IDs to suppress',
          },
          media_ids: { type: 'array', items: { type: 'string' }, description: 'Media file IDs for MMS' },
          link_tracking_enabled: { type: 'boolean', description: 'Enable link tracking' },
          link_tracking_links: {
            type: 'array',
            maxItems: 3,
            description:
              'Up to 3 tracked links per message, in tag order: the first answers {tracking_url}, the ' +
              'second {tracking_url_2}, the third {tracking_url_3} (use the tags in the message text, a ' +
              'follow-up, or a survey question; a tag with no link is rejected). Each tag becomes that ' +
              "recipient's own short link. Do not send together with the single-link fields below",
            items: {
              type: 'object',
              properties: {
                destination_url: {
                  type: 'string',
                  description:
                    'Redirect URL (max 2048). A {field} placeholder must be one of param_fields and is ' +
                    'replaced by the recipient value; may be exactly https://{<field>} (then fallback_url is required)',
                },
                param_fields: {
                  type: 'array',
                  maxItems: 10,
                  items: { type: 'string' },
                  description:
                    'Up to 10 unique per-recipient parameters (phone or a contact field name), appended as ' +
                    '&field=value after short_id unless a placeholder embeds them',
                },
                fallback_url: {
                  type: 'string',
                  description: 'Redirect for a whole-URL destination whose contact field is empty or invalid',
                },
              },
              required: ['destination_url'],
            },
          },
          link_tracking_destination_url: {
            type: 'string',
            description:
              'Alias for the first entry of link_tracking_links: its destination URL. May embed the selected link parameter via a ' +
              'placeholder named after it (e.g. ?utm_content=xyzd_{linkid}); without a placeholder ' +
              'the parameter is appended as its own query pair. May also be exactly ' +
              'https://{<link_tracking_param_field>} (e.g. https://{custom_url}) to send each ' +
              'recipient to the URL in that contact field; then link_tracking_fallback_url is required',
          },
          link_tracking_domain_id: { type: 'string', description: 'Tracking domain ID' },
          link_tracking_param_field: {
            type: 'string',
            description: 'Contact field carried on tracking-link redirects (phone or a custom-field name)',
          },
          link_tracking_fallback_url: {
            type: 'string',
            description:
              'Redirect for recipients whose link_tracking_param_field value is empty or not a valid ' +
              'URL. Required when link_tracking_destination_url is a whole-URL placeholder; rejected otherwise',
          },
          opt_out_footer_enabled: {
            type: 'boolean',
            description:
              'Whether the STOP=END opt-out footer is appended to every message (default true)',
          },
        },
        required: ['organization_id', 'name', 'phone_number_ids'],
        run: (client, args) => client.createProject(createProjectRequest(args)),
      },
      copy: {
        summary: 'Copy a project into a new draft. Never sends.',
        details:
          'The copy keeps the message, phone numbers, and settings but drops contact lists, schedule, and ' +
          'stats, and gets a versioned name (X becomes X_v2).',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.copyProject(s(args, 'id')),
      },
      test: {
        summary: 'Send real test messages to up to 50 phones.',
        charges: 'Charges for every test message sent.',
        details:
          'Delivers actual SMS or MMS. Numbers ending 555-0100 to 555-0199 are ' +
          'test phone numbers that never reach a phone and return a fixed outcome. An A/B test sends, and ' +
          'charges, one message per variant to each number. A number that has ' +
          'opted out is not sent or charged and is listed in `opted_out`; tell the user which were ' +
          'skipped. A 409 CONTACT_OPTED_OUT means every number has opted out and nothing was sent.',
        input: {
          id: idParam,
          phones: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 50,
            description: 'Recipient phone numbers for the test send',
          },
          merge_values: {
            type: 'object',
            additionalProperties: { type: 'string' },
            description:
              'Optional merge-tag values, keyed by tag name, applied to every phone in this test send. ' +
              "When supplied, no contact is sampled from the project's lists; every tag renders from these " +
              'values with the normal fallback chain (inline fallback, then org default, then standard ' +
              'default, then empty) for any tag not present here. Omit to sample from the lists as usual.',
          },
        },
        required: ['id', 'phones'],
        run: (client, args) => {
          const mergeValues = args.merge_values as Record<string, string> | undefined;
          return client.testProject(s(args, 'id'), {
            test_contacts: (args.phones as string[]).map((phone) =>
              mergeValues ? { phone, merge_values: mergeValues } : { phone },
            ),
          });
        },
      },
      schedule: {
        summary: 'Commit a broadcast or survey to its whole audience at a time, or resume a paused one.',
        charges: 'Charges for every message sent.',
        estimate: projectEstimate,
        details:
          'This is a real bulk send to every contact on the lists once the scheduled time arrives. ' +
          'Before confirming, read estimated_cost_cents and total_recipients in read_projects view detail, ' +
          'and the warnings in view send_check. ' + LIST_NOT_READY_RULE + ' A 409 `NO_SENDABLE_CONTACTS` means ' +
          'the lists hold no contact that can receive a text; choose another list.',
        input: {
          id: idParam,
          scheduled_at: {
            type: 'string',
            description:
              'ISO 8601 date-time at which to send (with offset). May be now or in the past - ' +
              'sending starts as soon as audience compilation finishes (no minimum lead time).',
          },
          scheduled_timezone: { ...scheduleTimezoneParam, description: 'One of the six supported US IANA zones' },
          daily_cap_bypass: {
            type: 'boolean',
            description:
              'Optional. Skip the reduced rate past the brand daily carrier limit and send T-Mobile ' +
              'recipients at full speed. Only applies to brands that have a T-Mobile daily limit on file (political brands have none today), ' +
              'whose T-Mobile recipients otherwise send at a reduced rate past the cap. ' +
              'A carrier rejection still pauses the project, and rejected messages are still billed. Defaults to false.',
          },
        },
        required: ['id', 'scheduled_at', 'scheduled_timezone'],
        run: (client, args) =>
          client.scheduleProject(s(args, 'id'), {
            scheduled_at: s(args, 'scheduled_at'),
            scheduled_timezone: s(args, 'scheduled_timezone') as ScheduleTimezone,
            daily_cap_bypass: args.daily_cap_bypass as boolean | undefined,
          }),
      },
      unschedule: {
        summary: 'Remove the schedule so it will not send. Safe to repeat.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.unscheduleProject(s(args, 'id')),
      },
      pause: {
        summary: 'Hold an active, sending, or scheduled project. Safe to repeat.',
        details:
          'Messages already handed to the carriers finish; everything else holds. An already paused project ' +
          'returns its current pause_reason. Resume with schedule, or start for a triggered project.',
        input: {
          id: idParam,
          reason: {
            type: 'string',
            minLength: 1,
            maxLength: 100,
            description: 'Optional short reason, returned as pause_reason on the project. Defaults to manual.',
          },
        },
        required: ['id'],
        run: (client, args) => {
          const reason = opt(args, 'reason');
          return client.pauseProject(s(args, 'id'), reason ? { reason } : undefined);
        },
      },
      start: {
        summary: 'Start or resume a triggered project, so it sends as its trigger fires.',
        charges: 'Charges for every message sent from then on, follow-ups included.',
        details:
          'Test it first. A 409 CONFLICT means the project is not triggered. A tag trigger\'s first start needs ' +
          'audience; with current_and_new it also texts everyone carrying the tag now, so say how many ' +
          '(read_tags member_count) before confirming. The result carries advisory `warnings` (`code`, ' +
          '`message`, `fix`); they never block the start, so surface them to the user.',
        input: { id: idParam, audience: audienceParam },
        required: ['id'],
        run: (client, args) => {
          const audience = opt(args, 'audience') as TriggerAudience | undefined;
          return client.startProject(s(args, 'id'), audience ? { audience } : undefined);
        },
      },
      end: {
        summary: 'End a triggered project. Final: it cannot be restarted.',
        details:
          'Recipients still waiting are not sent. A 409 CONFLICT means it is not triggered or was never ' +
          'started. Use pause to stop temporarily.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.endProject(s(args, 'id')),
      },
      add_recipient: {
        summary: 'Add one person to an active triggered project. Sends a real text.',
        charges: 'Charges for the message, and for each follow-up it sends.',
        details:
          'The person gets the project message now or after its delay (held until 8 AM if it comes due between ' +
          '10 PM and 8 AM their time). Answers queued with send_at, or already_entered with a reason: duplicate ' +
          '(a repeated occurrence_id) or already_entered (each person gets it at most once). A paused project ' +
          'returns 409 CONFLICT; an opted-out number returns 409 CONTACT_OPTED_OUT.',
        input: {
          id: idParam,
          phone_number: { type: 'string', description: 'US phone number in +1 E.164 format' },
          fields: recipientFields,
          occurrence_id: occurrenceIdParam,
        },
        required: ['id', 'phone_number'],
        run: (client, args) =>
          client.addProjectRecipient(s(args, 'id'), {
            phone_number: s(args, 'phone_number'),
            fields: args.fields as RecipientFields | undefined,
            occurrence_id: opt(args, 'occurrence_id'),
          }),
      },
      create_hook: {
        summary: 'Mint the inbound hook URL of a triggered project. Any previous URL stops working at once.',
        details: 'For tools that can POST (Zapier, Make, n8n). The URL is shown only in this result.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.createProjectHook(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_media',
    title: 'Write Media',
    about:
      "Build a file in the media library. It is ready immediately: put the result's id (media_id) in media_ids " +
      'when sending (write_projects create, write_conversations reply). Creating one is free.',
    write: { destructive: false },
    modes: {
      create_contact_card: {
        summary: 'Build a contact card (.vcf). Needs at least one of first_name, last_name, or organization.',
        details: 'Contact cards work on nearly every phone.',
        input: {
          first_name: { type: 'string', maxLength: 60 },
          last_name: { type: 'string', maxLength: 60 },
          organization: { type: 'string', maxLength: 100 },
          title: { type: 'string', maxLength: 100 },
          phones: {
            type: 'array',
            minItems: 1,
            maxItems: 3,
            items: {
              type: 'object',
              properties: {
                number: { type: 'string', description: 'E.164, such as +15551234567.' },
                type: { type: 'string', enum: ['cell', 'work', 'home'] },
              },
              required: ['number', 'type'],
              additionalProperties: false,
            },
          },
          email: { type: 'string' },
          url: { type: 'string', description: 'HTTPS URL.' },
          photo_media_id: { type: 'string', description: 'A ready image in the media library, used as a small square photo.' },
          organization_id: orgDefault,
          brand_id: { type: 'string', description: 'Optional brand to scope the file to.' },
        },
        required: ['phones'],
        run: (client, args) =>
          client.createContactCard({
            first_name: opt(args, 'first_name'),
            last_name: opt(args, 'last_name'),
            organization: opt(args, 'organization'),
            title: opt(args, 'title'),
            phones: args.phones as ContactCardPhone[],
            email: opt(args, 'email'),
            url: opt(args, 'url'),
            photo_media_id: opt(args, 'photo_media_id'),
            organization_id: opt(args, 'organization_id'),
            brand_id: opt(args, 'brand_id'),
          }),
      },
      create_calendar_invite: {
        summary: 'Build a calendar invite (.ics) for one event.',
        details:
          'starts_at and ends_at are ISO 8601 with a UTC offset or Z (ends_at after starts_at); the event is an ' +
          "exact instant, shown in each recipient's own time zone. Some phones show a calendar invite as a " +
          'file or a link.',
        input: {
          title: { type: 'string', minLength: 1, maxLength: 120 },
          starts_at: { type: 'string', description: 'ISO 8601 date-time with a UTC offset or Z.' },
          ends_at: { type: 'string', description: 'ISO 8601 date-time with a UTC offset or Z; after starts_at.' },
          location: { type: 'string', maxLength: 200 },
          url: { type: 'string', description: 'HTTPS URL.' },
          description: { type: 'string', maxLength: 1000 },
          organization_id: orgDefault,
          brand_id: { type: 'string', description: 'Optional brand to scope the file to.' },
        },
        required: ['title', 'starts_at', 'ends_at'],
        run: (client, args) =>
          client.createCalendarInvite({
            title: s(args, 'title'),
            starts_at: s(args, 'starts_at'),
            ends_at: s(args, 'ends_at'),
            location: opt(args, 'location'),
            url: opt(args, 'url'),
            description: opt(args, 'description'),
            organization_id: opt(args, 'organization_id'),
            brand_id: opt(args, 'brand_id'),
          }),
      },
    },
  },
  {
    name: 'read_message_stats',
    title: 'Read Message Stats',
    about: 'Aggregate text message stats across projects.',
    modes: {
      list: {
        summary: 'Totals and a daily breakdown for a date range, optionally for one organization, brand, or campaign.',
        input: {
          start_date: startDateParam,
          end_date: endDateParam,
          organization_id: orgFilter,
          brand_id: brandFilter,
          campaign_id: campaignFilter,
        },
        required: ['start_date', 'end_date'],
        run: (client, args) =>
          client.getMessageStats({
            startDate: s(args, 'start_date'),
            endDate: s(args, 'end_date'),
            organizationId: opt(args, 'organization_id'),
            brandId: opt(args, 'brand_id'),
            campaignId: opt(args, 'campaign_id'),
          }),
      },
    },
  },
  {
    name: 'read_conversations',
    title: 'Read Conversations',
    about:
      "Conversations: one thread between one of the organization's sending numbers and one contact, created by a " +
      'project send.',
    modes: {
      list: {
        summary: 'Conversations with at least one inbound message, across every organization, newest inbound first.',
        details:
          'Use this to recover inbound messages missed when a message.replied webhook endpoint was down: poll ' +
          'no more than once a minute, advancing updated_since to the newest last_inbound_at seen. There is no ' +
          'status filter; filter the results client side.',
        input: {
          project_id: { type: 'string', description: 'Filter to one project' },
          updated_since: {
            type: 'string',
            description:
              'RFC 3339 date-time or YYYY-MM-DD date (midnight UTC). Filters on last_inbound_at. Defaults to now ' +
              'minus 7 days; more than 90 days back is rejected.',
          },
          include_test: { type: 'boolean', description: 'Include test conversations. Defaults to false.' },
          limit: limitParam,
          cursor: cursorParam,
        },
        run: (client, args) =>
          client.listConversations({
            project_id: opt(args, 'project_id'),
            updated_since: opt(args, 'updated_since'),
            include_test: args.include_test as boolean | undefined,
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
          }),
      },
      detail: {
        summary: 'One conversation: status (active, inactive, or opted_out), contact, counts, last activity.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getConversation(s(args, 'id')),
      },
      messages: {
        summary: 'The messages in one conversation, newest first. Reading never marks the thread read.',
        input: { id: idParam, limit: limitParam, cursor: cursorParam },
        required: ['id'],
        run: (client, args) =>
          client.listConversationMessages(s(args, 'id'), {
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
          }),
      },
    },
  },
  {
    name: 'write_conversations',
    title: 'Write Conversations',
    about: 'Answer a contact inside an existing conversation. The API never opens a new one.',
    write: { destructive: false },
    modes: {
      reply: {
        summary: 'Send a real reply from the same number, on the same project. Needs text, a media id, or both.',
        charges: 'Charges per SMS segment, or one flat-rate MMS when media is attached.',
        details:
          'text is up to 10 SMS parts, or 1500 characters with media. A media id that is not usable returns ' +
          'MEDIA_NOT_USABLE and nothing is charged. ' + LINK_RULE + ' Final delivery state arrives on the ' +
          'message.sent / message.delivered / message.failed webhooks.',
        input: {
          id: idParam,
          text: { type: 'string', maxLength: 1600, description: 'The reply text to send. Optional when media_ids is given' },
          media_ids: {
            type: 'array',
            items: { type: 'string' },
            maxItems: 1,
            description: 'One media library id to send as MMS',
          },
        },
        required: ['id'],
        run: (client, args) =>
          client.replyToConversation(s(args, 'id'), {
            text: opt(args, 'text'),
            media_ids: args.media_ids as string[] | undefined,
          }),
      },
    },
  },
  {
    name: 'read_drafts',
    title: 'Read Drafts',
    about: 'AI replies to contacts: the ones waiting for approval and the record of those sent or rejected.',
    modes: {
      list: {
        summary: 'Drafts, newest first, one page at a time.',
        details:
          'status pending is what waits for approval; conversation_id with status sent is every AI reply sent in a ' +
          'conversation. Page until `next_cursor` is null.',
        input: {
          organization_id: orgFilter,
          project_id: { type: 'string', description: 'Filter to one project' },
          conversation_id: { type: 'string', description: 'Filter to one conversation' },
          status: { type: 'string', enum: ['pending', 'approved', 'sent', 'rejected'] },
          limit: limitParam,
          cursor: cursorParam,
        },
        run: (client, args) =>
          client.listDrafts({
            organization_id: opt(args, 'organization_id'),
            project_id: opt(args, 'project_id'),
            conversation_id: opt(args, 'conversation_id'),
            status: opt(args, 'status') as DraftStatus | undefined,
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
          }),
      },
      detail: {
        summary: 'One draft, with its record (`audit`) once approved.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getDraft(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_drafts',
    title: 'Write Drafts',
    about: 'Queue a reply for approval, send a waiting one, or dismiss it.',
    write: { destructive: false },
    modes: {
      submit: {
        summary: 'Store a reply you wrote as the pending draft of a conversation. Sends nothing.',
        details:
          'One plain text message of 160 characters or fewer: no emoji, curly quotes, long dashes or stock ' +
          'phrases. A 409 DRAFT_ALREADY_PENDING names the waiting draft_id; a 400 DRAFT_REFUSED names the ' +
          'reason. ' + LINK_RULE,
        input: {
          conversation_id: { type: 'string', description: 'The conversation to reply in' },
          text: { type: 'string', description: 'The reply' },
          in_reply_to_message_id: { type: 'string', description: 'Inbound message it answers. Defaults to the newest.' },
          model: { type: 'string', maxLength: 64, description: 'Your label for the AI that wrote it' },
        },
        required: ['conversation_id', 'text'],
        run: (client, args) =>
          client.submitDraft({
            conversation_id: s(args, 'conversation_id'),
            text: s(args, 'text'),
            in_reply_to_message_id: opt(args, 'in_reply_to_message_id'),
            model: opt(args, 'model'),
          }),
      },
      approve: {
        summary: 'Approve a pending draft and send it as a real text.',
        charges: 'Charges for the message.',
        details:
          'Show the user the exact text first (read_drafts) and pass the updated_at read with it: a 409 ' +
          'DRAFT_CHANGED means the draft was rewritten since, so show the new text and ask again. text replaces the wording and passes the same ' +
          'checks. A draft is sent once: 409 DRAFT_NOT_PENDING means it was already decided. ' + LINK_RULE,
        input: {
          id: idParam,
          updated_at: { type: 'string', description: 'The updated_at read with the draft' },
          text: { type: 'string', description: 'Wording to send instead' },
        },
        required: ['id', 'updated_at'],
        run: (client, args) => {
          const text = opt(args, 'text');
          return client.approveDraft(s(args, 'id'), {
            updated_at: s(args, 'updated_at'),
            ...(text !== undefined && { text }),
          });
        },
      },
      reject: {
        summary: 'Dismiss a pending draft. It is never sent.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.rejectDraft(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_generations',
    title: 'Write Generations',
    about: 'Have AI write text on request. Nothing is stored or sent.',
    write: { destructive: false },
    modes: {
      broadcast: {
        summary: 'Write one to three broadcast texts toward a goal.',
        charges: 'Charges one AI reply.',
        details:
          'Each text comes with its segments and send-check warnings. Use one as message_text, or several as ' +
          'variants, in write_projects create. Limited to 10 requests a minute.',
        input: {
          goal: { type: 'string', maxLength: 500, description: 'What the text should get people to do' },
          protocol: { type: 'string', enum: ['sms', 'mms'] },
          context: { type: 'string', maxLength: 2000, description: 'Facts, links and dates a text may use' },
          max_segments: { type: 'integer', minimum: 1, maximum: 3, description: 'Default 1' },
          project_id: { type: 'string', description: 'Write for this project; its organization pays' },
          organization_id: { type: 'string', description: 'Who pays without project_id. Defaults to the key owner.' },
        },
        required: ['goal', 'protocol'],
        run: (client, args) =>
          client.createGeneration({
            kind: 'broadcast',
            goal: s(args, 'goal'),
            protocol: s(args, 'protocol') as 'sms' | 'mms',
            context: opt(args, 'context'),
            max_segments: optNum(args, 'max_segments'),
            project_id: opt(args, 'project_id'),
            organization_id: opt(args, 'organization_id'),
          } satisfies CreateGenerationRequest),
      },
      report_summary: {
        summary: 'Write a summary of a sent project from its results. Free.',
        details: 'A 409 PROJECT_NOT_SENT means the project has not sent yet.',
        input: { project_id: { type: 'string', description: 'A project that has sent' } },
        required: ['project_id'],
        run: (client, args) => client.createGeneration({ kind: 'report_summary', project_id: s(args, 'project_id') }),
      },
    },
  },
  {
    name: 'read_email_campaigns',
    title: 'Read Email Campaigns',
    about: 'Email campaigns.',
    modes: {
      list: {
        summary: 'Campaigns with their status and audience counts.',
        input: {
          limit: limitParam,
          cursor: cursorParam,
          search: searchParam,
          status: {
            type: 'string',
            description: 'Filter by campaign status',
            enum: [
              'draft', 'awaiting_test', 'awaiting_approval', 'ready', 'scheduled', 'compiling', 'sending', 'paused',
              'completed', 'deleted',
            ],
          },
        },
        run: (client, args) =>
          client.listEmailCampaigns({
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
            search: opt(args, 'search'),
            status: opt(args, 'status') as never,
          }),
      },
      detail: {
        summary: 'One campaign, with "blocked": the reasons it will not schedule yet. Check it before scheduling.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getEmailCampaign(s(args, 'id')),
      },
      stats: {
        summary: 'Report tiles and per-link clicks for one campaign. Test and seed sends are excluded.',
        details: 'Cached for 60 seconds.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getEmailCampaignStats(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_email_campaigns',
    title: 'Write Email Campaigns',
    about: 'Send, hold, and stop email campaigns. Needs the email entitlement (403 ENTITLEMENT_REQUIRED without it).',
    write: { destructive: true },
    modes: {
      schedule: {
        summary: 'Send to every recipient at scheduled_at, or now without it. Also starts a triggered campaign.',
        charges: 'Charges for every email sent.',
        details:
          'This commits a real send. Read audience_count and "blocked" in read_email_campaigns view detail ' +
          "before confirming. A tag-triggered campaign's first start needs audience.",
        input: {
          id: idParam,
          scheduled_at: {
            type: 'string',
            description: 'ISO 8601 date-time. Omit to send immediately. A past date is rejected.',
          },
          audience: audienceParam,
        },
        required: ['id'],
        run: (client, args) =>
          client.scheduleEmailCampaign(s(args, 'id'), {
            ...(args.scheduled_at === undefined ? {} : { scheduled_at: s(args, 'scheduled_at') }),
            ...(args.audience === undefined ? {} : { audience: s(args, 'audience') as TriggerAudience }),
          }),
      },
      unschedule: {
        summary: 'Remove the schedule, returning the campaign to a draft state. Safe to repeat.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.unscheduleEmailCampaign(s(args, 'id')),
      },
      pause: {
        summary: 'Hold a scheduled, compiling, or sending campaign until resume. Safe to repeat.',
        details:
          'Messages already handed off still deliver; nothing more is sent. The pause_reason is always api, and ' +
          'the platform never resumes an api pause by itself. An already paused campaign returns its own ' +
          'pause_reason (which may be one the platform set) and any planned resume_at is cancelled. A 409 ' +
          'CONFLICT means the campaign is a draft, awaiting test or approval, ready, or completed. Works even ' +
          'while sending is suspended. Pausing an email in a sequence holds its follow-ups; a paused triggered ' +
          'campaign refuses new recipients.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.pauseEmailCampaign(s(args, 'id')),
      },
      resume: {
        summary: 'Resume a paused campaign now, or at resume_at. Sends real mail.',
        charges: 'Charges for every email still to be sent.',
        details:
          'Clears any pause reason and returns the campaign to the status it was paused from; if the cause ' +
          'still holds, the platform pauses it again (provider_refused after one more refused batch, balance ' +
          'or sender problems at the next batch). With resume_at more than a minute ahead the campaign stays ' +
          'paused and resumes at that time; resume_at is null otherwise, and a later pause cancels the plan. ' +
          'Only api, manual, and provider_refused pauses need this call; the others resume on their own once ' +
          'the cause clears. Errors: 409 SENDING_PAUSED (sending is suspended), 409 ' +
          'EMAIL_CAMPAIGN_TEST_REQUIRED (content changed during the pause: a human must send a test from the ' +
          'dashboard, then resume), 409 CONFLICT (draft, awaiting test or approval, ready, or completed), 400 ' +
          'for a past resume_at. An already running campaign returns 200 unchanged.',
        input: {
          id: idParam,
          resume_at: {
            type: 'string',
            description:
              'ISO 8601 date-time (Z or offset) to resume at. Omit to resume now. More than a minute in the past is rejected.',
          },
        },
        required: ['id'],
        run: (client, args) =>
          client.resumeEmailCampaign(s(args, 'id'), {
            ...(args.resume_at === undefined ? {} : { resume_at: s(args, 'resume_at') }),
          }),
      },
      end: {
        summary: 'End a triggered campaign. Final: recipients still waiting are not sent.',
        details: 'A 409 CONFLICT means it is not a triggered campaign that is sending or paused.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.endEmailCampaign(s(args, 'id')),
      },
      add_recipient: {
        summary: 'Add one person to a triggered campaign. Sends a real email.',
        charges: 'Charges for the email.',
        details:
          'The person gets the campaign email now or after its delay. Answers queued with send_at, or ' +
          'already_entered with a reason: duplicate (a repeated occurrence_id) or already_entered (each address ' +
          'gets it at most once). A paused campaign returns 409 CONFLICT; a suppressed address returns 422 with ' +
          'the reason.',
        input: {
          id: idParam,
          email: { type: 'string', description: 'Recipient email address' },
          fields: recipientFields,
          occurrence_id: occurrenceIdParam,
        },
        required: ['id', 'email'],
        run: (client, args) =>
          client.addEmailCampaignRecipient(s(args, 'id'), {
            email: s(args, 'email'),
            fields: args.fields as RecipientFields | undefined,
            occurrence_id: opt(args, 'occurrence_id'),
          }),
      },
      create_hook: {
        summary: 'Mint the inbound hook URL of a triggered campaign. Any previous URL stops working at once.',
        details: 'For tools that can POST (Zapier, Make, n8n). The URL is shown only in this result.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.createEmailCampaignHook(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_email_templates',
    title: 'Read Email Templates',
    about: 'Saved email templates.',
    modes: {
      list: {
        summary: 'Templates with their subject line and last-updated time, without the HTML body.',
        input: { limit: limitParam, cursor: cursorParam, search: searchParam },
        run: (client, args) =>
          client.listEmailTemplates({
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
            search: opt(args, 'search'),
          }),
      },
      detail: {
        summary: 'One template including its full HTML body, which can be large.',
        details:
          '"editor" is "html" for a template imported or hand-written as HTML, or "document" for one built in ' +
          "the dashboard's document editor; both are returned as rendered HTML here.",
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getEmailTemplate(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_email_domains',
    title: 'Read Email Domains',
    about: 'Email sending domains. A domain is usable for sending only once status is "active".',
    modes: {
      list: {
        summary: 'Domains and their DNS verification status.',
        input: { limit: limitParam, cursor: cursorParam, search: searchParam },
        run: (client, args) =>
          client.listEmailDomains({
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
            search: opt(args, 'search'),
          }),
      },
      detail: {
        summary: 'One domain with the DNS records the customer must publish by hand.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getEmailDomain(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_email_senders',
    title: 'Read Email Senders',
    about: 'Email sender identities (From addresses).',
    modes: {
      list: {
        summary:
          'Every sender. An identity missing a required physical address or disclaimer is paused rather than ' +
          'allowed to send.',
        run: (client) => client.listEmailSenders(),
      },
    },
  },
  {
    name: 'read_email_suppressions',
    title: 'Read Email Suppressions',
    about: 'Suppressed email addresses.',
    modes: {
      list: {
        summary: 'Addresses suppressed at organization, sender identity, or list scope.',
        input: {
          limit: limitParam,
          cursor: cursorParam,
          scope: {
            type: 'string',
            description: 'Suppression scope to filter by',
            enum: ['org', 'identity', 'list'],
          },
        },
        run: (client, args) =>
          client.listEmailSuppressions({
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
            scope: opt(args, 'scope') as never,
          }),
      },
    },
  },
  {
    name: 'read_billing',
    title: 'Read Billing',
    about: 'What the organization has spent.',
    modes: {
      usage: {
        summary: 'Usage totals and a per-category breakdown from the ledger for a date range.',
        input: { start_date: startDateParam, end_date: endDateParam, organization_id: orgFilter },
        required: ['start_date', 'end_date'],
        run: (client, args) =>
          client.getLedgerUsage({
            startDate: s(args, 'start_date'),
            endDate: s(args, 'end_date'),
            organizationId: opt(args, 'organization_id'),
          }),
      },
    },
  },
  {
    name: 'read_webhook_endpoints',
    title: 'Read Webhook Endpoints',
    about:
      'Outbound webhook endpoints and their delivery health: enabled, failing_since (start of the current run of ' +
      'failed deliveries, null while healthy), and disabled_reason ("consecutive_failures" when the platform ' +
      'switched it off after 3 days without a successful delivery). Endpoints and signing secrets are managed in ' +
      'the dashboard.',
    modes: {
      list: {
        summary: 'Every endpoint.',
        input: { limit: limitParam, cursor: cursorParam },
        run: (client, args) =>
          client.listWebhookEndpoints({ limit: optNum(args, 'limit'), cursor: opt(args, 'cursor') }),
      },
      detail: {
        summary: 'One endpoint: URL, subscribed event types, and health. The signing secret is never returned.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getWebhookEndpoint(s(args, 'id')),
      },
    },
  },
];

/** The parameter that picks a mode, or undefined for a read tool that only lists. */
function selectorOf(resource: Resource): 'action' | 'view' | undefined {
  if (resource.write) return 'action';
  return Object.keys(resource.modes).every((mode) => mode === 'list') ? undefined : 'view';
}

/** The mode a call without a selector means. An action is never assumed. */
function defaultMode(resource: Resource, args: Args): string | undefined {
  if (resource.write) return undefined;
  if (args.id !== undefined && resource.modes.detail) return 'detail';
  return resource.modes.list ? 'list' : undefined;
}

function modeLine(name: string, mode: Mode, selector: string | undefined): string {
  const required = mode.required ?? [];
  const optional = Object.keys(mode.input ?? {}).filter((field) => !required.includes(field));
  const fields = [
    required.length ? `required: ${required.join(', ')}` : '',
    optional.length ? `optional: ${optional.join(', ')}` : '',
  ].filter(Boolean);
  const label = selector ? `- ${name}: ` : '';
  return `${label}${mode.summary}${mode.charges ? ` ${mode.charges}` : ''} (${fields.join('; ') || 'no fields'})`;
}

/**
 * One advertised schema for a field several modes take: the constraints they agree on, and each
 * mode's description. The API that runs Claude refuses a tool whose input schema has a top-level
 * oneOf, so the modes are flattened here and each mode's own schema is enforced on the call.
 */
function mergeField(field: string, resource: Resource, selector: string | undefined): object {
  const uses = Object.entries(resource.modes)
    .filter(([, mode]) => mode.input?.[field])
    .map(([name, mode]) => ({ name, schema: mode.input![field] as Record<string, unknown> }));
  const [first, ...rest] = uses.map((use) => use.schema);
  const shared = Object.fromEntries(
    Object.entries(first!).filter(([key, value]) =>
      rest.every((schema) => JSON.stringify(schema[key]) === JSON.stringify(value)),
    ),
  );
  if (!selector) return shared;
  const texts = [...new Set(uses.map((use) => use.schema.description as string | undefined))];
  const description = texts
    .map((text) => {
      const names = uses.filter((use) => use.schema.description === text).map((use) => use.name);
      return `[${names.join(', ')}]${text ? ` ${text}` : ''}`;
    })
    .join(' ');
  return { ...shared, description };
}

function selectorParam(resource: Resource, selector: 'action' | 'view'): object {
  const details = Object.entries(resource.modes)
    .filter(([, mode]) => mode.details)
    .map(([name, mode]) => `${name}: ${mode.details}`);
  const omitted = resource.modes.list
    ? `Omit it to ${resource.modes.detail ? 'list, or to read one (detail) when id is given' : 'list'}.`
    : 'Required.';
  return {
    type: 'string',
    enum: Object.keys(resource.modes),
    description: [selector === 'view' ? omitted : 'What to do. Send only the fields that action takes.', ...details].join('\n\n'),
  };
}

function toTool(resource: Resource): Tool {
  const selector = selectorOf(resource);
  const modes = Object.values(resource.modes);
  const fields = [...new Set(modes.flatMap((mode) => Object.keys(mode.input ?? {})))];
  const alwaysRequired = fields.filter((field) => modes.every((mode) => mode.required?.includes(field)));
  const selectorRequired = selector && !resource.modes.list ? [selector] : [];
  return {
    name: resource.name,
    description: [
      resource.about + (resource.write ? ' Every action needs confirm: true.' : ''),
      ...Object.entries(resource.modes).map(([name, mode]) => modeLine(name, mode, selector)),
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        ...(selector ? { [selector]: selectorParam(resource, selector) } : {}),
        ...(resource.write ? { confirm: confirmParam } : {}),
        ...Object.fromEntries(fields.map((field) => [field, mergeField(field, resource, selector)])),
      },
      required: [...selectorRequired, ...alwaysRequired],
      additionalProperties: false,
    },
    annotations: resource.write
      ? { title: resource.title, readOnlyHint: false, destructiveHint: resource.write.destructive, idempotentHint: false }
      : { title: resource.title, readOnlyHint: true },
  };
}

const TOOLS: Tool[] = RESOURCES.map(toTool);

const ajv = new AjvJsonSchemaValidator();

/** Compiled once per mode: the provider keeps every schema object it is given, so one built per call would leak. */
const VALIDATORS = new Map(
  RESOURCES.flatMap((resource) => Object.values(resource.modes)).map((mode) => [
    mode,
    ajv.getValidator({ type: 'object', properties: mode.input ?? {} }),
  ]),
);

/** Picks the mode a call names and holds its arguments to that mode's own schema. */
function resolveCall(resource: Resource, rawArgs: Args): { label: string; mode: Mode; args: Args } {
  const selector = selectorOf(resource);
  const { confirm: _confirm, ...fields } = rawArgs;
  const args = resource.write ? fields : { ...rawArgs };
  const chosen = (selector ? args[selector] : undefined) ?? defaultMode(resource, args);
  if (selector) delete args[selector];
  const names = Object.keys(resource.modes);
  if (typeof chosen !== 'string' || !names.includes(chosen)) {
    throw new Error(`${resource.name} needs ${selector} to be one of: ${names.join(', ')}.`);
  }
  const mode = resource.modes[chosen]!;
  const label = selector ? `${resource.name} ${selector} ${chosen}` : resource.name;
  const input = mode.input ?? {};
  const missing = (mode.required ?? []).filter((field) => args[field] === undefined);
  const unknown = Object.keys(args).filter((field) => !Object.hasOwn(input, field));
  if (missing.length > 0 || unknown.length > 0) {
    const problems = [
      missing.length ? `needs ${missing.join(', ')}` : '',
      unknown.length ? `does not take ${unknown.join(', ')}` : '',
    ].filter(Boolean);
    throw new Error(`${label} ${problems.join(' and ')}. ${modeLine(chosen, mode, undefined)}`);
  }
  const checked = VALIDATORS.get(mode)!(args);
  if (!checked.valid) throw new Error(`${label} was not sent: ${checked.errorMessage}.`);
  return { label, mode, args };
}

/** What the user must be told before saying yes, with the API's own estimate when it holds one. */
async function confirmationRequest(
  label: string,
  mode: Mode,
  args: Args,
  getClient: () => PoliticalCommsClient,
): Promise<string> {
  const parts = [`Not run: ${label} needs confirm: true.`, mode.summary];
  if (mode.charges) {
    let estimate: string | undefined;
    try {
      estimate = await mode.estimate?.(getClient(), args);
    } catch {
      // A missing key or an unreachable API must not hide the refusal; the user hears "no estimate".
    }
    parts.push(
      mode.charges,
      estimate ?? 'No cost estimate is available for this action: tell the user it charges, and do not guess an amount.',
    );
  }
  parts.push('Ask the user to confirm the exact action, then call the tool again with confirm: true.');
  return parts.join(' ');
}

async function start(): Promise<void> {
  const server = new Server(
    { name: 'political-comms', version: '0.31.0' },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS },
  );

  // The SDK client is created lazily so tools/list works without an API key.
  let client: PoliticalCommsClient | null = null;

  const docs = createDocsClient();

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...TOOLS, ...DOCS_TOOLS] }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: rawArgs } = request.params;
    const args: Args = (rawArgs as Args) ?? {};

    // Public pages: answered before the API client exists, so they work without a key.
    if (DOCS_TOOL_NAMES.has(name)) {
      try {
        return name === 'search_docs'
          ? textResult(await docs.search(s(args, 'query')))
          : { content: [{ type: 'text', text: await docs.get(s(args, 'slug')) }] };
      } catch (cause) {
        return errorResult(cause instanceof Error ? cause.message : String(cause));
      }
    }

    const resource = RESOURCES.find((entry) => entry.name === name);
    if (!resource) return errorResult(`Unknown tool: ${name}`);

    const getClient = () => (client ??= new PoliticalCommsClient({ baseUrl: process.env.POLITICAL_COMMS_BASE_URL }));

    let call: ReturnType<typeof resolveCall>;
    try {
      call = resolveCall(resource, args);
    } catch (cause) {
      return errorResult(cause instanceof Error ? cause.message : String(cause));
    }

    if (resource.write && args.confirm !== true) {
      return errorResult(await confirmationRequest(call.label, call.mode, call.args, getClient));
    }

    let api: PoliticalCommsClient;
    try {
      api = getClient();
    } catch (cause) {
      return errorResult(
        (cause instanceof Error ? cause.message : String(cause)) +
          ' A human must create a key in the Political Comms dashboard (Admin > Settings > API and webhooks) and set ' +
          'POLITICAL_COMMS_API_KEY in this MCP server configuration.',
      );
    }

    try {
      return textResult(await call.mode.run(api, call.args));
    } catch (cause) {
      if (cause instanceof PoliticalCommsError) {
        return errorResult(
          `Political Comms API error ${cause.code} (HTTP ${cause.statusCode}): ${cause.message}. ` +
            recoveryHint(cause),
        );
      }
      return errorResult(cause instanceof Error ? cause.message : String(cause));
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

start().catch((cause) => {
  console.error(cause instanceof Error ? cause.message : String(cause));
  process.exit(1);
});
