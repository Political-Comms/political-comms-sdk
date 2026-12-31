import type {
  AddFundsRequest,
  CreateExportRequest,
  CreateOrganizationRequest,
  CreateWebhookEndpointRequest,
  ExportType,
  GetBalanceQuery,
  LedgerEntryType,
  ListExportsQuery,
  ListInvoicesQuery,
  ListLedgerEntriesQuery,
  ProjectExportFile,
  UpdateBalanceRequest,
  UpdateOrganizationBranding,
  UpdateOrganizationRequest,
  UpdateWebhookEndpointRequest,
  WebhookEventType,
  GetWebhookEndpointQuery,
} from '@political-comms/sdk';
import {
  choice,
  endDateParam,
  flag,
  idempotencyKeyParam,
  idParam,
  orgDefault,
  orgFilter,
  pageParams,
  startDateParam,
  text,
} from './params.js';
import { bodyOf, dollars, nullable, opt, s, type Fields, type Resource } from './resource.js';

const EVENT_TYPES = [
  'message.sent', 'message.delivered', 'message.failed', 'message.replied', 'link.clicked', 'email.delivered',
  'email.bounced', 'email.complained', 'email.unsubscribed', 'email.clicked', 'email.replied', 'email.sent',
  'email.failed', 'email.opened', 'contact_list.analyzed', 'draft.status_changed', 'conversation.status_changed',
  'brand.status_changed', 'campaign.status_changed', 'campaign_verify_request.status_changed',
  'toll_free_verification.status_changed', 'export.status_changed', 'contact_list.status_changed',
] satisfies WebhookEventType[];

const EXPORT_TYPES = ['project_results', 'ledger', 'email_recipients'] satisfies ExportType[];
const LEDGER_TYPES = ['usage', 'payment', 'refund', 'adjustment'] satisfies LedgerEntryType[];
const EXPORT_FILES = ['data_export', 'responses', 'survey_responses', 'link_clicks'] satisfies ProjectExportFile[];

const contactFields = {
  name: text('The name the app shows for the organization'),
  contact_first_name: text('Account contact'),
  contact_last_name: text('Account contact'),
  contact_email: text('Account contact'),
};

const profileFields = nullable({
  phone: text("The account contact's phone, E.164"),
  support_email: text('Where people in it, and in the organizations below it, are told to ask for help'),
  billing_email: text('Where billing email goes'),
  website: text('An http or https address'),
  street: text('Mailing address, first line'),
  street2: text('Mailing address, second line'),
  city: text('Mailing address'),
  state: text('Mailing address, two-letter code'),
  postal_code: text('Mailing address'),
});

const brandingParam = {
  type: 'object',
  description:
    'How the app looks. A field left out keeps its value; null clears it. The logo, icon and title also show in ' +
    'the organizations below, unless they have their own.',
  properties: nullable({
    page_title: text('Browser tab title'),
    logo_media_id: text('A ready image from read_media, up to 2 MB'),
    favicon_media_id: text('A ready image from read_media'),
    primary_color: text('Hue, saturation and lightness, such as 215 60% 35%'),
    primary_color_dark: text('The dark mode color, in the same form'),
    corner_style: choice(['sharp', 'rounded', 'pill'], 'How round buttons and cards are'),
    font: choice(['system', 'inter', 'serif', 'mono'], 'The app font'),
  } satisfies Fields<UpdateOrganizationBranding>),
  additionalProperties: false,
} as const;

const endpointFields = {
  name: text('Your label, unique in the organization'),
  url: text('A public https address with no username or password'),
  event_types: {
    type: 'array',
    items: { type: 'string', enum: EVENT_TYPES },
    description: 'Events to send. Replaces the whole list. A new endpoint defaults to message.sent, message.delivered and message.failed.',
  },
  enabled: flag('Whether events are delivered. Events that happen while it is off are not sent later.'),
} satisfies Fields<UpdateWebhookEndpointRequest>;

export const ACCOUNT_RESOURCES: Resource[] = [
  {
    name: 'read_organizations',
    title: 'Read Organizations',
    about: 'Organizations visible to the API key. Also useful as a credential check.',
    modes: {
      list: {
        summary: 'Organizations with status and parent organization, one page at a time.',
        input: pageParams,
        run: (client, args) => client.listOrganizationsPage(bodyOf(args)),
      },
      detail: {
        summary: 'One organization with its contact, mailing address and branding.',
        details: 'In branding, null means inherited from the organization above, not missing.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getOrganization(s(args, 'id')),
      },
      hierarchy: {
        summary: 'The full organization tree, with nested child organizations and their brands.',
        input: { organization_id: orgFilter },
        run: (client, args) => client.getHierarchy({ organizationId: opt(args, 'organization_id') }),
      },
    },
  },
  {
    name: 'write_organizations',
    title: 'Write Organizations',
    about: 'Create a sub-organization, or change the contact details and branding of one. Free.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Create a sub-organization under your own, or under one below it.',
        details:
          'It starts active with an empty balance and standard prices. No user is created and no email is sent; a ' +
          'person finishes agreements, business details and payment in the app. Two organizations may share a name, ' +
          'so look in read_organizations before repeating a call. An organization that may not have ' +
          'sub-organizations returns 403 ENTITLEMENT_REQUIRED.',
        input: {
          organization_id: text('The organization to create it under. Defaults to the key owner.'),
          ...contactFields,
          ...profileFields,
        } satisfies Fields<CreateOrganizationRequest>,
        required: Object.keys(contactFields),
        run: (client, args) => client.createOrganization(bodyOf(args)),
      },
      update: {
        summary: 'Change contact details or branding. Send only the fields to change.',
        details:
          'For a logo, add the image with write_media import, wait until read_media shows it ready, then send its id ' +
          'as branding.logo_media_id. A color that cannot be read is a 400 that says which way to move it.',
        input: {
          id: idParam,
          ...contactFields,
          ...profileFields,
          branding: brandingParam,
        } satisfies Fields<UpdateOrganizationRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updateOrganization(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'read_billing',
    title: 'Read Billing',
    about: 'What the organization has to spend, has spent, and pays for each product.',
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
      usage_by_organization: {
        summary: 'Ledger entries for a date range grouped by the organization that initiated each one.',
        details:
          'At most 31 days, no older than 180 days. Every kind of entry is listed, payments and refunds included, so ' +
          'filter on eventType for usage alone. Charges are negative; organization_id narrows to that ledger.',
        input: { start_date: startDateParam, end_date: endDateParam, organization_id: orgFilter },
        required: ['start_date', 'end_date'],
        run: (client, args) =>
          client.getLedgerUsageByInitiator({
            startDate: s(args, 'start_date'),
            endDate: s(args, 'end_date'),
            organizationId: opt(args, 'organization_id'),
          }),
      },
      prices: {
        summary: 'What one organization pays per unit of each product. Read it before quoting any cost.',
        details:
          'unit says what one unit_price buys (an SMS is billed per segment). volume_tiers, when not null, are the ' +
          'monthly volume prices. The campaign_10dlc fee is monthly, and write_campaigns submit charges three months ' +
          'at once (one for POLITICAL). The key needs the billing permission.',
        input: { organization_id: orgDefault, ...pageParams },
        run: (client, args) => client.listPrices(bodyOf(args)),
      },
      balance: {
        summary: 'Money available, auto-recharge settings and saved cards.',
        details: 'available is what a send or purchase is checked against. payment_methods null means unreadable now.',
        input: { organization_id: orgDefault } satisfies Fields<GetBalanceQuery>,
        run: (client, args) => client.getBalance(bodyOf(args)),
      },
      ledger: {
        summary: 'Charges, payments, refunds and adjustments, newest first, one page at a time.',
        details: 'Texts and lookups are one entry per day and project. A range is at most 365 days.',
        input: {
          organization_id: orgDefault,
          type: choice(LEDGER_TYPES, 'Only this type'),
          from: text('First day, YYYY-MM-DD in UTC. Defaults to 29 days before to.'),
          to: text('Last day, YYYY-MM-DD in UTC. Defaults to today.'),
          ...pageParams,
        } satisfies Fields<ListLedgerEntriesQuery>,
        run: (client, args) => client.listLedgerEntries(bodyOf(args)),
      },
      invoices: {
        summary: 'Monthly statements of the last 12 closed months, with PDF links.',
        input: { organization_id: orgDefault, ...pageParams } satisfies Fields<ListInvoicesQuery>,
        run: (client, args) => client.listInvoices(bodyOf(args)),
      },
    },
  },
  {
    name: 'write_billing',
    title: 'Write Billing',
    about:
      "Put money on the key owner's balance. The API key needs the billing permission, which a key has only if " +
      'it was chosen when the key was created.',
    write: { destructive: true },
    modes: {
      add_funds: {
        summary: 'Add money from the default saved card. Needs your own idempotency_key.',
        charges: 'Charges the saved card. This cannot be undone here.',
        details:
          'After a timeout, a 502 PAYMENT_UNCONFIRMED or a 409 IDEMPOTENCY_CONFLICT the card may have been charged: ' +
          'call again with the SAME idempotency_key and the same amount; a new key can charge twice. status ' +
          'processing means the same. 402 PAYMENT_DECLINED charged nothing: after the card is fixed, use a new key.',
        estimate: async (_client, args) => `This charges ${dollars(Number(args.amount))} to the default saved card.`,
        input: {
          amount: { type: 'number', minimum: 5, maximum: 50000, description: 'US dollars, in whole cents' },
          idempotency_key: idempotencyKeyParam,
        } satisfies Fields<AddFundsRequest> & { idempotency_key: object },
        required: ['amount', 'idempotency_key'],
        run: (client, args) =>
          client.addFunds({ amount: Number(args.amount) }, { idempotencyKey: s(args, 'idempotency_key') }),
      },
      card_link: {
        summary: 'Get a link where a person types a card, when none is saved. Card numbers never go through here.',
        details:
          'Give the url to the person who should pay; do not open it yourself. It works for 30 minutes and ends ' +
          'once a card is saved; read_billing view balance then lists it in payment_methods. A link never replaces an existing default card. 10 links an hour.',
        run: (client) => client.createCardLink(),
      },
      auto_recharge: {
        summary: 'Turn auto-recharge on or off, or change its amounts. A key with a daily add-funds limit can only turn it off (403 otherwise).',
        charges: 'When on, charges the saved card by itself, within about a minute if already below threshold.',
        details: 'target must be at least 50 above threshold. Turning it on needs both amounts, sent now or earlier.',
        input: {
          auto_recharge: {
            type: 'object',
            description: 'Send only what changes',
            properties: {
              enabled: { type: 'boolean' },
              threshold: { type: 'number', description: 'Recharge when the balance falls below this many dollars' },
              target: { type: 'number', description: 'Top up to this many dollars' },
            },
            minProperties: 1,
            additionalProperties: false,
          },
        } satisfies Fields<UpdateBalanceRequest>,
        required: ['auto_recharge'],
        run: (client, args) => client.updateBalance(bodyOf(args)),
      },
    },
  },
  {
    name: 'read_webhook_endpoints',
    title: 'Read Webhook Endpoints',
    about:
      'Outbound webhook endpoints and their delivery health: enabled, failing_since (start of the current run of ' +
      'failed deliveries, null while healthy), and disabled_reason ("consecutive_failures" when the platform ' +
      'switched it off after 3 days of failures, over at least 3 events, without a successful delivery).',
    modes: {
      list: {
        summary: 'Endpoints, one page at a time.',
        input: { organization_id: orgFilter, ...pageParams },
        run: (client, args) => client.listWebhookEndpoints(bodyOf(args)),
      },
      detail: {
        summary: 'One endpoint: URL, subscribed event types, and health. The signing secret is never returned.',
        details:
          'deliveries adds recent_deliveries: up to 100 from the last 7 days, newest first, each with its event, ' +
          'status (pending, delivered or failed), http_status and error.',
        input: {
          id: idParam,
          deliveries: choice(['all', 'failed'], 'Add the recent deliveries, or only the failed ones'),
        } satisfies Fields<GetWebhookEndpointQuery> & { id: object },
        required: ['id'],
        run: (client, args) => client.getWebhookEndpoint(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'write_webhook_endpoints',
    title: 'Write Webhook Endpoints',
    about: 'Set up where event notifications are sent. Free.',
    write: { destructive: true },
    modes: {
      create: {
        summary: 'Create an endpoint. The result carries its signing secret, shown only once.',
        details:
          'Tell the user to store secret now, as their server needs it to check signatures; no later read returns ' +
          'it. If the response is lost, a repeat with the same name is a 409: find the endpoint and use ' +
          'rotate_secret. The key needs public:read as well as public:write, here and for update.',
        input: { organization_id: orgDefault, ...endpointFields } satisfies Fields<CreateWebhookEndpointRequest>,
        required: ['name', 'url'],
        run: (client, args) => client.createWebhookEndpoint(bodyOf(args)),
      },
      update: {
        summary: 'Change the name, URL or events, or turn it on or off with enabled.',
        details: 'enabled true also turns back on an endpoint the platform switched off after failed deliveries.',
        input: { id: idParam, ...endpointFields },
        required: ['id'],
        run: (client, args) => client.updateWebhookEndpoint(s(args, 'id'), bodyOf(args)),
      },
      rotate_secret: {
        summary: 'Replace the signing secret. The old one stops being used at once.',
        details:
          "Until the user's server has the new secret, its signature checks fail. The secret is shown only in this " +
          'result, and every call makes another.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.rotateWebhookEndpointSecret(s(args, 'id')),
      },
      test: {
        summary: 'Send the endpoint one sample message.sent event. No text is sent.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.testWebhookEndpoint(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_exports',
    title: 'Read Exports',
    about: 'CSV exports asked for with write_exports.',
    modes: {
      list: {
        summary: 'Exports with their status, newest first, one page at a time, without download links.',
        input: {
          type: choice(EXPORT_TYPES, 'Filter by what was exported'),
          organization_id: orgFilter,
          ...pageParams,
        } satisfies Fields<ListExportsQuery>,
        run: (client, args) => client.listExports(bodyOf(args)),
      },
      detail: {
        summary: 'One export; once completed, with download_url, a link to the CSV that works for five minutes.',
        details:
          'The link needs no API key, so give it only to the user. Read again for a new one. status is processing, ' +
          'completed, failed (see status_reason) or expired.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getExport(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_exports',
    title: 'Write Exports',
    about: 'Ask for a CSV of your data. Free, and nobody is emailed.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Build a CSV of one project, one ledger, or one email campaign. Then poll read_exports for the link.',
        details:
          'project_results needs project_id and takes file; ledger takes organization_id, from and to; ' +
          'email_recipients needs email_campaign_id. The project and email files hold personal data. A 409 ' +
          'NO_DATA_TO_EXPORT means there is nobody to list yet.',
        input: {
          type: choice(EXPORT_TYPES, 'What to export'),
          project_id: text('project_results only'),
          file: choice(
            EXPORT_FILES,
            'project_results only: data_export is everyone texted with delivery and replies, responses one row per ' +
              'reply, survey_responses one row per person, link_clicks one row per click.',
          ),
          organization_id: text('ledger only: whose ledger. Defaults to the key owner.'),
          from: text('ledger only: first day, YYYY-MM-DD in UTC. Defaults to 29 days before to; at most 365 days.'),
          to: text('ledger only: last day, YYYY-MM-DD in UTC. Defaults to today.'),
          email_campaign_id: text('email_recipients only'),
        } satisfies Fields<CreateExportRequest>,
        required: ['type'],
        run: (client, args) => client.createExport(bodyOf(args)),
      },
    },
  },
];
