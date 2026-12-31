import type {
  CreateGenerationRequest,
  EmailTemplateGenerationRequest,
  DraftStatus,
  ListConversationsQuery,
  ReplyIssue,
  ReplyLeaning,
  ReplyReaction,
} from '@political-comms/sdk';
import {
  LINK_RULE,
  brandFilter,
  campaignFilter,
  choice,
  cursorParam,
  endDateParam,
  idParam,
  limitParam,
  orgFilter,
  startDateParam,
  texts,
  idempotencyKeyParam,
} from './params.js';
import { bodyOf, opt, optNum, s, type Args, type Fields, type Resource } from './resource.js';

const REACTIONS = [
  'yes', 'already_did', 'cannot', 'maybe', 'question', 'no', 'stop', 'distrust', 'hostile', 'wrong_person', 'comment',
  'other',
] satisfies ReplyReaction[];

const ISSUES = [
  'economy', 'cost_of_living', 'taxes_spending', 'healthcare', 'abortion', 'immigration', 'crime_safety', 'guns',
  'education', 'housing', 'energy_environment', 'social_security_medicare', 'foreign_policy', 'elections_voting',
  'civil_rights', 'government_trust', 'infrastructure', 'veterans', 'candidate_party', 'other',
] satisfies ReplyIssue[];

const LEANINGS = ['support', 'oppose', 'undecided', 'unclear'] satisfies ReplyLeaning[];

const replyFields = {
  id: idParam,
  text: { type: 'string', maxLength: 1600, description: 'The reply text. Optional when media_ids is given' },
  media_ids: {
    type: 'array',
    items: { type: 'string' },
    maxItems: 1,
    description: 'One media library id, sent as MMS',
  },
};

const replyOf = (args: Args) => ({
  text: opt(args, 'text'),
  media_ids: args.media_ids as string[] | undefined,
});

export const CONVERSATIONS_RESOURCES: Resource[] = [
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
          organization_id: orgFilter,
          project_id: { type: 'string', description: 'Filter to one project' },
          updated_since: {
            type: 'string',
            description:
              'RFC 3339 date-time or YYYY-MM-DD date (midnight UTC). Filters on last_inbound_at. Defaults to now ' +
              'minus 7 days; more than 90 days back is rejected.',
          },
          include_test: { type: 'boolean', description: 'Include test conversations. Defaults to false.' },
          reply_reaction: choice(REACTIONS, "How the contact's newest labeled reply took the ask. Send project_id with it."),
          reply_issue: choice(ISSUES, 'The issue that reply raises. Send project_id with it.'),
          reply_leaning: choice(LEANINGS, 'Which way that reply leans. Send project_id with it.'),
          limit: limitParam,
          cursor: cursorParam,
        } satisfies Fields<ListConversationsQuery>,
        run: (client, args) => client.listConversations(bodyOf(args)),
      },
      detail: {
        summary: 'One conversation: status (active, inactive for closed, or opted_out), contact, counts, last activity.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getConversation(s(args, 'id')),
      },
      messages: {
        summary: 'The messages in one conversation, newest first, with what each text you sent cost. Reading never marks the thread read.',
        input: { id: idParam, limit: limitParam, cursor: cursorParam },
        required: ['id'],
        run: (client, args) =>
          client.listConversationMessages(s(args, 'id'), {
            limit: optNum(args, 'limit'),
            cursor: opt(args, 'cursor'),
          }),
      },
      check_reply: {
        summary: 'Check the wording of a reply before sending it. Sends nothing and is free.',
        details:
          'Give the same text and media_ids as write_conversations reply. The answer has warnings, each with code, ' +
          'severity, message and fix; an empty list means nothing was found. public_shortener and numeric_link ' +
          'would be refused when sent. The key needs public:write.',
        input: replyFields,
        required: ['id'],
        run: (client, args) => client.replyToConversation(s(args, 'id'), { ...replyOf(args), check_only: true }),
      },
    },
  },
  {
    name: 'write_conversations',
    title: 'Write Conversations',
    about: 'Answer a contact inside an existing conversation, or label the thread. The API never opens a new one.',
    write: { destructive: false },
    modes: {
      reply: {
        summary: 'Send a real reply from the same number, on the same project. Needs text, a media id, or both.',
        charges: 'Charges per SMS segment, or one flat-rate MMS when media is attached.',
        details:
          'text is up to 10 SMS parts, or 1500 characters with media. A media id that is not usable returns ' +
          'MEDIA_NOT_USABLE and nothing is charged. ' + LINK_RULE + ' read_conversations check_reply checks the ' +
          'wording first, free. Final delivery state arrives on the ' +
          'message.sent / message.delivered / message.failed webhooks.',
        input: replyFields,
        required: ['id'],
        run: (client, args) => client.replyToConversation(s(args, 'id'), replyOf(args)),
      },
      update: {
        summary: 'Add inbox tags to a conversation, mark it read, or close or reopen it. Free, and messages nobody.',
        details:
          'Send at least one of add_tags, read and status. A conversation whose contact opted out cannot be closed or ' +
          'reopened: a 409 CONTACT_OPTED_OUT, and nothing is applied. This never opts anyone out: an opt-out tag is a 400. These are inbox ' +
          'labels, not the contact tags of write_tags.',
        input: {
          id: idParam,
          add_tags: { ...texts("Tag names, case-sensitive: match the organization's inbox tags"), minItems: 1 },
          read: { type: 'boolean', enum: [true], description: 'true marks every message read. It cannot be undone.' },
          status: choice(
            ['active', 'inactive'],
            'inactive closes the conversation, active reopens it. A reply from the contact reopens it.',
          ),
        },
        required: ['id'],
        run: (client, args) => client.updateConversation(s(args, 'id'), bodyOf(args)),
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
      email_template: {
        summary: 'Write one email (subject, preview line, HTML) from a brief, or revise source_html.',
        charges: 'Charges one email draft, only when the answer carries the email.',
        details:
          'Save it with write_email_templates create. The answer can take up to about 40 seconds. ' + LINK_RULE + ' An HTTP 409 with ' +
          'code IDEMPOTENCY_CONFLICT means the email is still being written: call again with the SAME ' +
          'idempotency_key and arguments after the seconds in Retry-After (not shown here; a few seconds is enough). ' +
          'No second charge. The key answers with the same email for 30 days; a new key writes, and can charge, a ' +
          'second email. Needs the email entitlement.',
        input: {
          brief: { type: 'string', minLength: 10, maxLength: 4000, description: 'What the email should say, with its facts, dates and links' },
          brand_colors: {
            type: 'object',
            description: 'Six-digit hex colors such as #1D4ED8; leave out for a neutral design',
            properties: {
              primary: { type: 'string' },
              secondary: { type: 'string' },
              accent: { type: 'string', description: 'Buttons and links' },
            },
            additionalProperties: false,
          },
          source_html: { type: 'string', description: 'An email to revise, at most 48 KB; brief then says what to change' },
          organization_id: { type: 'string', description: 'Who pays and whose email it is. Defaults to the key owner.' },
          idempotency_key: idempotencyKeyParam,
        } satisfies Fields<EmailTemplateGenerationRequest, 'kind'> & { idempotency_key: object },
        required: ['brief', 'idempotency_key'],
        run: (client, args) => {
          const { idempotency_key: _key, ...fields } = args;
          return client.createGeneration(
            { ...(fields as Omit<EmailTemplateGenerationRequest, 'kind'>), kind: 'email_template' },
            { idempotencyKey: s(args, 'idempotency_key') },
          );
        },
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
];
