import type {
  AddEmailSuppressionsRequest,
  CreateEmailCampaignRequest,
  CreateEmailSenderRequest,
  CreateEmailTemplateRequest,
  EmailCampaignStatus,
  EmailRecipientStatus,
  EmailSuppressionScope,
  ListEmailCampaignRecipientsQuery,
  ListEmailCampaignsQuery,
  ListEmailSuppressionsQuery,
  TriggerAudience,
  UpdateEmailCampaignRequest,
  UpdateEmailSenderRequest,
} from '@political-comms/sdk';
import {
  SKIP_DAYS,
  audienceParam,
  choice,
  flag,
  idParam,
  occurrenceIdParam,
  orgDefault,
  orgFilter,
  pageParams,
  recipientFields,
  scheduleTimezoneParam,
  searchParam,
  tagIdsParam,
  text,
  texts,
  triggerParam,
} from './params.js';
import { bodyOf, nullable, opt, s, type Fields, type RecipientFields, type Resource } from './resource.js';

const CAMPAIGN_STATUSES = [
  'draft', 'awaiting_test', 'awaiting_approval', 'ready', 'scheduled', 'compiling', 'sending', 'paused', 'completed',
  'deleted',
] satisfies EmailCampaignStatus[];

const RECIPIENT_STATUSES = [
  'queued', 'sent', 'deferred', 'delivered', 'bounced', 'complained', 'rejected', 'failed', 'suppressed', 'not_sent',
] satisfies EmailRecipientStatus[];

const SCOPES = ['org', 'identity', 'domain'] satisfies EmailSuppressionScope[];

const sequenceParam = {
  type: 'object',
  description:
    'Up to 9 follow-up emails, sent in order to the people the first email reached. A step waits delay_days and ' +
    'sends at send_time, or waits delay_hours (1-72). Unsubscribes, bounces and complaints always end it. Each ' +
    'follow-up is charged when it sends. On update it replaces the whole list: a step left out is dropped, so send ' +
    'every step to keep with its id.',
  properties: {
    stop_on_reply: { type: 'boolean', description: 'Default true' },
    stop_on_click: { type: 'boolean', description: 'Default false' },
    thread_replies: { type: 'boolean', description: "Send follow-ups in the first email's thread. Default false." },
    steps: {
      type: 'array',
      minItems: 1,
      maxItems: 9,
      items: {
        type: 'object',
        properties: {
          id: text('On update only: the step to keep and change'),
          template_id: text('The email to send (read_email_templates)'),
          subject: text("Defaults to the template's subject"),
          preheader: { type: ['string', 'null'] },
          delay_days: { type: 'integer', minimum: 0, maximum: 365, description: 'Days after the previous email; at least 1 with a trigger' },
          send_time: text('Local HH:MM; required with delay_days'),
          delay_hours: { type: 'integer', minimum: 1, maximum: 72 },
        },
        required: ['template_id'],
        additionalProperties: false,
      },
    },
  },
  required: ['steps'],
  additionalProperties: false,
} as const;

/** What an update may clear with null; a create simply leaves these out. */
const clearableCampaignFields = {
  preheader: text('Preview text'),
  source_code: text('Your source code for donations'),
  segment_id: text('A ready email segment (read_segments) to send to. Not with a trigger.'),
};

const campaignFields = {
  name: text('Campaign name'),
  sender_identity_id: text('An active sender (read_email_senders)'),
  list_ids: { ...texts('Contact lists with emails to send to. Omit for a triggered campaign.'), minItems: 1, maxItems: 50 },
  suppression_list_ids: texts('Contact lists to leave out'),
  tag_ids: tagIdsParam('Also send to contacts carrying ANY of these tags. Not for triggered campaigns.'),
  require_tag_ids: tagIdsParam('Keep only recipients carrying ALL of these tags'),
  suppression_tag_ids: tagIdsParam('Leave out recipients carrying any of these tags'),
  template_id: text('Start from a saved template. Send this, or subject and html.'),
  subject: text('Subject line'),
  html: text('The email body as HTML, at most 200 KB'),
  refcode: text('Your refcode for donation links'),
  append_utm: flag('Add UTM parameters to links'),
  is_repermission: flag('A re-permission email, which frequency holds do not apply to'),
  tracking_domain_id: {
    type: ['string', 'null'],
    description: 'Link domain (read_tracking_domains). Omit for the obvious default; null uses the platform link host.',
  },
  require_approval: flag('A person must approve it before it can be scheduled'),
  trigger: triggerParam,
  timezone: { ...scheduleTimezoneParam, description: 'Default America/New_York' },
  sequence_send_time: text('Triggered campaigns only: HH:MM, required with a next_day trigger start'),
  skip_days: {
    type: 'array',
    items: { type: 'string', enum: SKIP_DAYS },
    maxItems: SKIP_DAYS.length,
    description: 'Days the campaign does not send on; what is due goes on the next day. Default none.',
  },
};

const testAddresses = { ...texts('1 to 5 email addresses'), minItems: 1, maxItems: 5 } as const;

const TEST_CHARGE = 'Charges your email rate for every email sent.';

const templateFields = {
  name: text('1-255 characters'),
  content: {
    type: 'object',
    description: 'The email itself. On update it replaces the whole stored body.',
    properties: {
      subject: { type: 'string', maxLength: 900 },
      preheader: { type: 'string', maxLength: 255 },
      html: text('At most 200 KB. Link to hosted images instead of embedding them.'),
      text: text('Plain text version. Made from the HTML when omitted.'),
    },
    required: ['subject', 'html'],
    additionalProperties: false,
  },
};

const templateDescription = { description: text('A note about the template, up to 2000 characters') };

const LINT_RULE =
  'The save works either way, but a campaign cannot be scheduled while lint.errors in the result is not empty: tell ' +
  'the user what it says and fix it.';

const senderFields = {
  from_name: text('The name recipients see'),
  reply_to: text('Where replies go'),
  physical_address: { type: ['string', 'null'], description: 'Postal address for the footer. Needed before the sender can be active.' },
  disclaimer: {
    type: ['string', 'null'],
    description: 'Paid-for-by text. Needed before the sender can be active, unless disclaimer_required is false.',
  },
  disclaimer_required: flag('Whether its mail needs a paid-for-by disclaimer. Defaults to true for a verified committee.'),
  authorized_by_candidate: {
    type: ['boolean', 'null'],
    description: 'Whether a candidate or their committee authorized this mail. Ask the user; null when not answered.',
  },
} satisfies Fields<UpdateEmailSenderRequest, 'status'>;

export const EMAIL_RESOURCES: Resource[] = [
  {
    name: 'read_email_campaigns',
    title: 'Read Email Campaigns',
    about: 'Email campaigns.',
    modes: {
      list: {
        summary: 'Campaigns with their status and audience counts.',
        input: {
          organization_id: orgFilter,
          search: searchParam,
          status: choice(CAMPAIGN_STATUSES, 'Filter by campaign status'),
          ...pageParams,
        } satisfies Fields<ListEmailCampaignsQuery>,
        run: (client, args) => client.listEmailCampaigns(bodyOf(args)),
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
      report: {
        summary: 'Totals and rates for one campaign, with the breakdowns named in sections.',
        details: 'Rates are fractions from 0 to 1. Opens are approximate: some mail apps load images by themselves.',
        input: { id: idParam, sections: text('Comma-separated: links, bounces, complaints, timeline. Omit for totals only.') },
        required: ['id'],
        run: (client, args) => client.getEmailCampaignReport(s(args, 'id'), bodyOf(args)),
      },
      recipients: {
        summary: 'Each recipient of one campaign and what happened to their email, newest first, one page at a time.',
        details:
          'Personal data. status not_sent lists the people skipped, with not_sent_reason, for 90 days after the ' +
          'campaign finishes. A cursor belongs to the status it was read with.',
        input: {
          id: idParam,
          status: choice(RECIPIENT_STATUSES, 'Latest outcome'),
          ...pageParams,
        } satisfies Fields<ListEmailCampaignRecipientsQuery> & { id: object },
        required: ['id'],
        run: (client, args) => client.listEmailCampaignRecipients(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'write_email_campaigns',
    title: 'Write Email Campaigns',
    about: 'Create, test, send, hold, and stop email campaigns. Needs the email entitlement (403 ENTITLEMENT_REQUIRED without it).',
    write: { destructive: true },
    modes: {
      create: {
        summary: 'Create a draft campaign. Sends and charges nothing by itself.',
        details:
          'It needs a template_id or subject and html, and list_ids, tag_ids or segment_id. For a triggered campaign ' +
          'pass trigger instead of lists and tags: each address gets it at most once. A tagged address is emailed ' +
          'only while subscribed on a list the sending domain can use. Then test, approve if required, and schedule.',
        input: {
          ...campaignFields,
          ...clearableCampaignFields,
          sequence: sequenceParam,
        } satisfies Fields<CreateEmailCampaignRequest>,
        required: ['name', 'sender_identity_id'],
        run: (client, args) => client.createEmailCampaign(bodyOf(args)),
      },
      update: {
        summary: 'Change a campaign that is not sending or finished. May return it to draft, so read status.',
        details:
          'A change to the message, sender or audience needs a new test and clears an approval; a scheduled campaign ' +
          'then goes back to draft and does not send until it is scheduled again. A compiling, sending or completed ' +
          'campaign is a 409 CONFLICT. sequence is accepted on the first email only, and null drops every follow-up.',
        input: {
          id: idParam,
          ...campaignFields,
          ...nullable({ ...clearableCampaignFields, sequence: sequenceParam }),
        } satisfies Fields<UpdateEmailCampaignRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updateEmailCampaign(s(args, 'id'), bodyOf(args)),
      },
      copy: {
        summary: 'Copy a campaign into a new draft, without its lists, schedule, test or approval. Never sends.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.copyEmailCampaign(s(args, 'id')),
      },
      test: {
        summary: 'Send the campaign as real email to 1 to 5 addresses.',
        charges: TEST_CHARGE,
        details:
          'Every campaign needs a test of its current content before it can be scheduled. Testing the first email of ' +
          'a sequence sends every email in it. An empty sent in the result tested nothing: skipped lists suppressed ' +
          'addresses and failed the refused ones. Then read status: ready or awaiting_approval.',
        input: { id: idParam, to: testAddresses },
        required: ['id', 'to'],
        run: (client, args) => client.testEmailCampaign(s(args, 'id'), bodyOf(args)),
      },
      approve: {
        summary: 'Approve a campaign that is awaiting_approval, moving it to ready. Sends nothing.',
        details:
          'Approval is a decision for a person: show the user the email and audience first. It is recorded under ' +
          'this API key. Use schedule next. It also approves a paused campaign whose approval an edit cleared, once the ' +
          'new content is tested (409 EMAIL_CAMPAIGN_TEST_REQUIRED); that one stays paused, so use resume next.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.approveEmailCampaign(s(args, 'id')),
      },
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
          'EMAIL_CAMPAIGN_TEST_REQUIRED (content changed during the pause: use test, ' +
          'then resume), 409 EMAIL_CAMPAIGN_APPROVAL_REQUIRED (that edit cleared the approval: use approve, then ' +
          'resume), 409 CONFLICT (draft, awaiting test or approval, ready, or completed), 400 ' +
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
        input: { organization_id: orgFilter, search: searchParam, ...pageParams },
        run: (client, args) => client.listEmailTemplates(bodyOf(args)),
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
    name: 'write_email_templates',
    title: 'Write Email Templates',
    about: 'Save, change and test email templates. Needs the email entitlement.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a template from a subject and HTML. Free.',
        details: LINT_RULE,
        input: { ...templateFields, ...templateDescription } satisfies Fields<CreateEmailTemplateRequest>,
        required: ['name', 'content'],
        run: (client, args) => client.createEmailTemplate(bodyOf(args)),
      },
      update: {
        summary: 'Change a template. Free. Campaigns already made from it keep their own copy.',
        details:
          LINT_RULE + ' New content for a template built in the visual designer is a 409 CONFLICT; its name and ' +
          'description can still change.',
        input: { id: idParam, ...templateFields, ...nullable(templateDescription) },
        required: ['id'],
        run: (client, args) => client.updateEmailTemplate(s(args, 'id'), bodyOf(args)),
      },
      test: {
        summary: 'Send the template as real email to 1 to 5 addresses.',
        charges: TEST_CHARGE,
        details: 'It does not count as the test a campaign needs: use write_email_campaigns test for that.',
        input: { id: idParam, to: testAddresses, sender_identity_id: text('The sender to send from (read_email_senders)') },
        required: ['id', 'to', 'sender_identity_id'],
        run: (client, args) => client.testEmailTemplate(s(args, 'id'), bodyOf(args)),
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
        input: { organization_id: orgFilter, search: searchParam, ...pageParams },
        run: (client, args) => client.listEmailDomains(bodyOf(args)),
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
    name: 'write_email_domains',
    title: 'Write Email Domains',
    about: 'Set up a domain to send email from. Free. Needs the email entitlement.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Add a sending domain. Its owner must then publish DNS records.',
        details:
          'The records take about a minute to appear: read_email_domains detail lists them under dns_records. Give ' +
          'them to the user to publish, then use verify. A domain the organization already has is a 409 CONFLICT.',
        input: {
          domain: text('The root domain, such as example.org, without https:// or a path'),
          organization_id: orgDefault,
        },
        required: ['domain'],
        run: (client, args) => client.createEmailDomain(bodyOf(args)),
      },
      verify: {
        summary: 'Check the DNS records now. The domain can send once status is active.',
        details: 'New records can take time to appear, so read status and each record in the result before trying again.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.verifyEmailDomain(s(args, 'id')),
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
        input: { organization_id: orgFilter },
        run: (client, args) => client.listEmailSenders({ organization_id: opt(args, 'organization_id') }),
      },
      detail: {
        summary: 'One sender.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getEmailSender(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_email_senders',
    title: 'Write Email Senders',
    about: 'Create and change sender identities (From addresses). Free. Needs the email entitlement.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Create a sender as a draft. It cannot send until set_status turns it on.',
        details: 'An address the organization already uses is a 409 CONFLICT.',
        input: {
          email_domain_id: text('A domain from read_email_domains; it need not be verified yet'),
          from_local_part: text('The part of the From address before the @. It cannot be changed later.'),
          ...senderFields,
          organization_id: orgDefault,
        } satisfies Fields<CreateEmailSenderRequest>,
        required: ['email_domain_id', 'from_local_part', 'from_name', 'reply_to'],
        run: (client, args) => client.createEmailSender(bodyOf(args)),
      },
      update: {
        summary: 'Change the name, reply address or compliance details.',
        details: 'Clearing a detail an active sender needs pauses it, so read status in the result.',
        input: { id: idParam, ...senderFields },
        required: ['id'],
        run: (client, args) => client.updateEmailSender(s(args, 'id'), bodyOf(args)),
      },
      set_status: {
        summary: 'Turn a sender on (active) or off (paused). Campaigns cannot send from a paused sender.',
        details: 'active is a 400 until the domain is active and the physical address and any needed disclaimer are set.',
        input: { id: idParam, status: choice(['active', 'paused'], 'The new status') },
        required: ['id', 'status'],
        run: (client, args) => client.updateEmailSender(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'read_email_suppressions',
    title: 'Read Email Suppressions',
    about: 'Suppressed email addresses.',
    modes: {
      list: {
        summary: 'Addresses suppressed for the organization, one sender identity, or one sending domain.',
        input: {
          organization_id: orgDefault,
          scope: choice(SCOPES, 'Suppression scope to filter by'),
          ...pageParams,
        } satisfies Fields<ListEmailSuppressionsQuery>,
        run: (client, args) => client.listEmailSuppressions(bodyOf(args)),
      },
    },
  },
  {
    name: 'write_email_suppressions',
    title: 'Write Email Suppressions',
    about: 'Stop email to addresses. Free. Needs the email entitlement.',
    write: { destructive: false },
    modes: {
      add: {
        summary: 'Suppress up to 5000 addresses, so no campaign in the scope emails them.',
        details:
          'This server cannot undo it, so confirm the addresses with the user. Malformed addresses come back in ' +
          'invalid; already_suppressed lists the ones that keep an earlier unsubscribe, complaint or bounce. For phone numbers, use write_contact_lists import with purpose do_not_contact.',
        input: {
          scope: choice(SCOPES, 'org for every sender, identity for one sender, domain for one sending domain'),
          emails: { ...texts('Addresses to suppress'), minItems: 1, maxItems: 5000 },
          reason: choice(['manual', 'unsubscribe'], 'Defaults to manual'),
          sender_identity_id: text('Required when scope is identity'),
          email_domain_id: text('Required when scope is domain'),
        } satisfies Fields<AddEmailSuppressionsRequest>,
        required: ['scope', 'emails'],
        run: (client, args) => client.addEmailSuppressions(bodyOf(args)),
      },
    },
  },
];
