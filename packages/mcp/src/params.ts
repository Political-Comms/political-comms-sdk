import type { SkipDay } from '@political-comms/sdk';

export const idParam = { type: 'string', description: 'Resource ID' } as const;
export const orgFilter = { type: 'string', description: 'Filter to a specific descendant organization' } as const;
export const brandFilter = { type: 'string', description: 'Filter to a specific brand' } as const;
export const campaignFilter = { type: 'string', description: 'Filter to a specific campaign' } as const;
export const startDateParam = { type: 'string', description: 'Start date in YYYY-MM-DD format' } as const;
export const endDateParam = { type: 'string', description: 'End date in YYYY-MM-DD format' } as const;
export const triggerParam = {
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

export const scheduleTimezoneParam = {
  type: 'string',
  enum: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],
} as const;

export const audienceParam = {
  type: 'string',
  enum: ['current_and_new', 'new_only'],
  description:
    'Tag triggers only, required on the first start: current_and_new also sends to everyone carrying the ' +
    'tag now, new_only only to contacts tagged from now on. Ask the user which; refused for anything else.',
} as const;

export const orgDefault = { type: 'string', description: 'Organization. Defaults to the key owner.' } as const;

export const recipientFields = {
  type: 'object',
  description:
    'Optional merge-tag values for this recipient (up to 50 keys, scalar values). They are stored on ' +
    'the recipient and appear in reports, exports, and webhook contact.custom_fields.',
  additionalProperties: { type: ['string', 'number', 'boolean'] },
} as const;

export const occurrenceIdParam = {
  type: 'string',
  maxLength: 128,
  description: 'Your id for the event, so a retry of the same event is a no-op',
} as const;

export const tagIdsParam = (description: string) =>
  ({ type: 'array', items: { type: 'string' }, maxItems: 50, description }) as const;

export const SKIP_DAYS = [
  'new_years_day', 'easter_sunday', 'memorial_day', 'independence_day', 'labor_day', 'thanksgiving', 'christmas_eve',
  'christmas_day', 'new_years_eve', 'mlk_day', 'presidents_day', 'juneteenth', 'columbus_day', 'veterans_day',
  'black_friday', 'cyber_monday', 'day_before_thanksgiving', 'super_bowl_sunday', 'mothers_day', 'fathers_day',
  'halloween',
] satisfies SkipDay[];

/** Sent when a paged list is called without a limit, so one call cannot fill the model's context. */
export const DEFAULT_PAGE_SIZE = 50;

export const limitParam = {
  type: 'number',
  description: `Rows per page, 1-200. Defaults to ${DEFAULT_PAGE_SIZE}.`,
} as const;

export const cursorParam = {
  type: 'string',
  description:
    'Opaque cursor from the previous page next_cursor. Page until next_cursor is null; never parse a cursor.',
} as const;

export const searchParam = {
  type: 'string',
  description: 'Case-insensitive substring match.',
} as const;

export const LINK_RULE =
  'Text with a public link shortener (such as bit.ly) or a link to a numeric IP address is refused with 400.';

export const TAG_CONSENT_RULE =
  'A tagged contact is only sent to through a list row the sender can use: a tagged phone must be on ' +
  'a live contact list this project can send to (unscoped, or scoped to its own brand, toll-free ' +
  'number, or short code), and a tagged email address must be subscribed on a list the sending domain ' +
  'can use. Tags never reach a contact who is on no such list. Opt-outs and unsubscribes always apply.';

export const text = (description: string) => ({ type: 'string', description }) as const;

export const flag = (description: string) => ({ type: 'boolean', description }) as const;

export const choice = <T extends string>(values: readonly T[], description: string) =>
  ({ type: 'string', enum: values, description }) as const;

export const texts = (description: string) =>
  ({ type: 'array', items: { type: 'string' }, description }) as const;

const replyText = (description: string) => ({ type: ['string', 'null'], description }) as const;

/** The STOP and START reply settings of a campaign and of a short code. */
export const replySettings = {
  optout_reply_prefix: replyText('Text before the standard reply to STOP; null for none'),
  optout_reply_suffix: replyText('Text after the standard reply to STOP; null for none'),
  optout_keywords: texts('Extra words that opt a person out. Replaces the list.'),
  optin_reply_prefix: replyText('Text before the standard reply to START; null for none'),
  optin_reply_suffix: replyText('Text after the standard reply to START; null for none'),
  optin_keywords: texts('Extra words that opt a person back in. Replaces the list.'),
};

export const pageParams = { limit: limitParam, cursor: cursorParam } as const;

/**
 * Required from the caller wherever a repeat could charge twice. A key made inside the tool would be
 * new on every call, so a retry would look like a second purchase.
 */
export const idempotencyKeyParam = {
  type: 'string',
  minLength: 16,
  maxLength: 200,
  description:
    'A unique string you choose for this one charge, such as a UUID. After a timeout or an unconfirmed answer, ' +
    'call again with the SAME key and the same arguments; a new key can charge twice.',
} as const;
