import type {
  CreateProjectRequest,
  CreateSurveyProjectRequest,
  EstimateProjectRequest,
  ListProjectsQuery,
  PoliticalCommsClient,
  ProjectFollowUps,
  ProjectStatsStatusFilter,
  ProjectVariantInput,
  ScheduleTimezone,
  SkipDay,
  SurveyQuestionInput,
  TrackedLink,
  Trigger,
  TriggerAudience,
  UpdateProjectRequest,
} from '@political-comms/sdk';
import {
  LINK_RULE,
  SKIP_DAYS,
  TAG_CONSENT_RULE,
  audienceParam,
  brandFilter,
  campaignFilter,
  choice,
  cursorParam,
  endDateParam,
  idParam,
  limitParam,
  occurrenceIdParam,
  orgDefault,
  orgFilter,
  pageParams,
  recipientFields,
  scheduleTimezoneParam,
  startDateParam,
  tagIdsParam,
  text,
  triggerParam,
} from './params.js';
import {
  bodyOf,
  dollars,
  nullable,
  opt,
  optNum,
  refuseArgs,
  s,
  type Args,
  type Fields,
  type RecipientFields,
  type Resource,
} from './resource.js';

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

const LIST_NOT_READY_RULE =
  'A 409 `LIST_ANALYSIS_IN_PROGRESS` means a contact list is still being analyzed; wait until ' +
  'read_contact_lists shows `analysis.status` `complete`, then retry. A 409 `LIST_ARCHIVED` names a list ' +
  'whose contacts were removed 12 months after upload; choose another list.';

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

/** What the API estimated when the project was last saved; follow-ups are already in it. */
async function projectEstimate(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  const { data } = await client.getProject(s(args, 'id'));
  if (!data?.estimated_cost_cents) return undefined;
  const recipients = data.total_recipients ? ` (${data.total_recipients.toLocaleString('en-US')} recipients)` : '';
  return `The API estimates ${dollars(data.estimated_cost_cents / 100)} for the whole project${recipients}, as of when it was last saved. Tell the user that amount.`;
}

const createFields = {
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
};

/** Neither can change once the project exists. */
const { organization_id: _organization, type: _type, ...editableFields } = createFields;

const {
  ai_reply_limit, goal, additional_context, variants, follow_ups, link_tracking_destination_url,
  link_tracking_domain_id, link_tracking_param_field, link_tracking_fallback_url,
} = editableFields;

const updateFields = {
  ...editableFields,
  ...nullable({
    ai_reply_limit, goal, additional_context, variants, follow_ups, link_tracking_destination_url,
    link_tracking_domain_id, link_tracking_param_field, link_tracking_fallback_url,
  }),
} satisfies Fields<UpdateProjectRequest, 'phone_number_id'>;

const estimateFields = {
  organization_id: orgDefault,
  channel: createFields.channel,
  protocol: createFields.protocol,
  message_text: createFields.message_text,
  variants,
  media_ids: createFields.media_ids,
  contact_list_ids: createFields.contact_list_ids,
  tag_ids: createFields.tag_ids,
  require_tag_ids: createFields.require_tag_ids,
  suppression_tag_ids: createFields.suppression_tag_ids,
  suppression_list_ids: createFields.suppression_list_ids,
  campaign_id: text('The 10DLC campaign you will send on, so opt-outs of its brand are left out of the count'),
  toll_free_verification_id: text('With channel toll-free: the verification you will send on, for the same reason'),
  phone_number_ids: createFields.phone_number_ids,
  opt_out_footer_enabled: createFields.opt_out_footer_enabled,
  follow_ups,
  link_tracking_enabled: createFields.link_tracking_enabled,
  link_tracking_links: createFields.link_tracking_links,
  link_tracking_destination_url,
  link_tracking_domain_id,
  link_tracking_param_field,
  link_tracking_fallback_url,
} satisfies Fields<EstimateProjectRequest>;

const STATS_STATUSES = ['draft', 'active', 'completed', 'paused', 'all'] satisfies ProjectStatsStatusFilter[];

export const PROJECTS_RESOURCES: Resource[] = [
  {
    name: 'read_projects',
    title: 'Read Projects',
    about: 'Messaging projects. A project is one composed send: message text, sending numbers, and contact lists.',
    modes: {
      list: {
        summary: 'Projects, optionally for one organization, brand, or campaign, one page at a time.',
        input: {
          organization_id: orgFilter,
          brand_id: brandFilter,
          campaign_id: campaignFilter,
          type: choice(['broadcast', 'survey', 'triggered'], 'Filter by project type'),
          ...pageParams,
        } satisfies Fields<ListProjectsQuery>,
        run: (client, args) => client.listProjectsPage(bodyOf(args)),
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
        summary: 'What people replied (reactions and issues), A/B test figures, link clicks, sends by the hour, and why messages failed.',
        input: {
          id: idParam,
          sections: { type: 'string', description: 'Comma-separated: insights, variants, links, timeline, errors. Defaults to insights,variants.' },
        },
        required: ['id'],
        run: (client, args) => client.getProjectReport(s(args, 'id'), { sections: opt(args, 'sections') }),
      },
      send_check: {
        summary: 'Advisory warnings and a send-time hint before one project sends. They never block a send.',
        details:
          '`warnings` each carry `code`, `severity` (high, medium, low), `message`, and `fix` (public link ' +
          'shortener, opt-out missing, brand name missing, restricted terms, spam styling, unicode characters, ' +
          'link domain unhealthy or new, list not analyzed, recipients outside 8 AM to 9 PM their own time; new codes ' +
          'may appear); `send_time_hint` (or null) ' +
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
      estimate: {
        summary: 'What a broadcast would reach and cost, before creating it. Saves, sends and charges nothing.',
        details:
          'Needs protocol and message_text, or variants, plus at least one list or tag. estimated_cost_cents ' +
          'includes follow-ups, priced as if nobody leaves; audience says who was left out and why.',
        input: estimateFields,
        run: (client, args) => client.estimateProject(bodyOf(args)),
      },
      all_stats: {
        summary: 'Stats per project for the projects created in a date range (at most 31 days, none older than 90).',
        details: 'Both dates are counted in full, in UTC. Page with limit and offset.',
        input: {
          start_date: startDateParam,
          end_date: endDateParam,
          organization_id: orgFilter,
          brand_id: brandFilter,
          campaign_id: campaignFilter,
          status: choice(STATS_STATUSES, 'Only projects in this status; the summary covers them alone'),
          limit: { type: 'number', minimum: 1, maximum: 1000, description: 'Projects to return. Default 100.' },
          offset: { type: 'number', minimum: 0, description: 'Projects to skip. Default 0.' },
        },
        required: ['start_date', 'end_date'],
        run: (client, args) =>
          client.getAllProjectStats({
            startDate: s(args, 'start_date'),
            endDate: s(args, 'end_date'),
            organizationId: opt(args, 'organization_id'),
            brandId: opt(args, 'brand_id'),
            campaignId: opt(args, 'campaign_id'),
            status: opt(args, 'status') as ProjectStatsStatusFilter | undefined,
            limit: optNum(args, 'limit'),
            offset: optNum(args, 'offset'),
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
        input: createFields,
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
          'skipped. A 409 CONTACT_OPTED_OUT means every number has opted out and nothing was sent. ' +
          'Messages not queued, or not covered by the balance, are not charged and are listed in ' +
          '`not_queued` with a `reason`; tell the user which were not sent.',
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
      update: {
        summary: 'Change a draft, awaiting_test, ready, or paused project. It must then be tested again.',
        details:
          'Send only the fields to change; the fields follow the project type, as on create. Any edit moves it to ' +
          'awaiting_test and clears an approval. Changing channel, brand_id, campaign_id or ' +
          'toll_free_verification_id needs the whole setup for the channel plus phone_number_ids. variants, ' +
          'questions, follow_ups and each list or tag array replace what is there. To resume a paused project ' +
          'after an edit: test, then schedule; nobody already sent to is sent again. ai_auto_send or ' +
          'ai_reply_limit alone apply in any status without a new test.',
        input: { id: idParam, ...updateFields },
        required: ['id'],
        run: (client, args) => client.updateProject(s(args, 'id'), bodyOf(args)),
      },
      approve: {
        summary: 'Approve a project that is awaiting_approval, moving it to ready. Sends nothing.',
        details:
          'Approval is a decision for a person: show the user the message, audience and estimated cost first. It is ' +
          'recorded under this API key. Use schedule or start next. A 409 PROJECT_APPROVERS_PENDING means a required ' +
          'email approver has not approved: wait for them, or have an admin remove that approver.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.approveProject(s(args, 'id')),
      },
      reject: {
        summary: 'Send a project that is awaiting_approval back to awaiting_test.',
        input: { id: idParam, reason: { type: 'string', description: 'Why. Not shown on the project.' } },
        required: ['id'],
        run: (client, args) => {
          const reason = opt(args, 'reason');
          return client.rejectProject(s(args, 'id'), reason ? { reason } : undefined);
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
];
