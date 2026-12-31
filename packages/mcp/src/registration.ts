import type {
  BrandEntityType,
  BrandVertical,
  CampaignUseCase,
  CreateBrandRequest,
  CreateCampaignRequest,
  CursorQuery,
  ListCampaignsQuery,
  PoliticalCommsClient,
  SubmitCampaignRequest,
  UpdateBrandRequest,
  UpdateCampaignRequest,
  VetBrandRequest,
} from '@political-comms/sdk';
import { brandFilter, choice, flag, idParam, orgDefault, orgFilter, pageParams, replySettings, text, texts } from './params.js';
import { bodyOf, dollars, feeQuote, s, unitPrice, type Args, type Fields, type Resource } from './resource.js';

const ENTITY_TYPES = ['PRIVATE_PROFIT', 'PUBLIC_PROFIT', 'NON_PROFIT', 'GOVERNMENT'] satisfies BrandEntityType[];

const VERTICALS = [
  'AGRICULTURE', 'COMMUNICATION', 'CONSTRUCTION', 'EDUCATION', 'ENERGY', 'ENTERTAINMENT', 'FINANCIAL', 'GAMBLING',
  'GOVERNMENT', 'HEALTHCARE', 'HOSPITALITY', 'INSURANCE', 'MANUFACTURING', 'NGO', 'POLITICAL', 'REAL_ESTATE', 'RETAIL',
  'TECHNOLOGY',
] satisfies BrandVertical[];

const USE_CASES = [
  '2FA', 'ACCOUNT_NOTIFICATION', 'CUSTOMER_CARE', 'DELIVERY_NOTIFICATION', 'FRAUD_ALERT', 'HIGHER_EDUCATION',
  'LOW_VOLUME', 'MARKETING', 'MIXED', 'POLLING_VOTING', 'PUBLIC_SERVICE_ANNOUNCEMENT', 'SECURITY_ALERT',
  'AGENTS_FRANCHISES', 'CARRIER_EXEMPT', 'CHARITY', 'EMERGENCY', 'K12_EDUCATION', 'M2M', 'POLITICAL', 'PROXY',
  'PUBLIC_SAFETY_RESTRICTED', 'SOCIAL', 'SOLE_PROPRIETOR', 'SWEEPSTAKE', 'TRIAL', 'UCAAS_HIGH', 'UCAAS_LOW',
] satisfies CampaignUseCase[];

const contactNumbers = (description: string) =>
  ({
    type: 'array',
    description,
    items: {
      type: 'object',
      properties: { phone: text('E.164'), label: text('Who the number belongs to') },
      required: ['phone'],
      additionalProperties: false,
    },
  }) as const;

const brandFields = {
  company_name: text('Legal name, exactly as on the tax filing'),
  display_name: text('The name recipients know. Defaults to company_name.'),
  entity_type: choice(ENTITY_TYPES, 'Legal form. Needed before submit.'),
  vertical: choice(VERTICALS, 'Industry. POLITICAL for campaigns, committees and PACs. Defaults to COMMUNICATION.'),
  ein: text('XX-XXXXXXX. Needed before submit.'),
  email: text('Contact email the registry may write to. Needed before submit.'),
  phone: text('Contact phone, E.164. Needed before submit.'),
  first_name: text('Contact. Needed before submit.'),
  last_name: text('Contact. Needed before submit.'),
  website: text('With its scheme. Needed before submit.'),
  street: text('Needed before submit'),
  city: text('Needed before submit'),
  state: text('Two-letter code. Needed before submit.'),
  postal_code: text('Needed before submit'),
  country: choice(['US'], 'Only US brands can be registered'),
  stock_symbol: text('Needed before submit for PUBLIC_PROFIT'),
  stock_exchange: text('Needed before submit for PUBLIC_PROFIT'),
  notes: text('Internal note, never sent to the registry'),
  test_numbers: contactNumbers('Numbers that receive test sends for this brand. Replaces the list.'),
  seed_numbers: contactNumbers('Numbers added to every send for this brand, billed like any recipient. Replaces the list.'),
} satisfies Fields<UpdateBrandRequest>;

const campaignFields = {
  name: text('Your name for the campaign'),
  use_case: choice(USE_CASES, 'Fixed once submitted. A political brand uses POLITICAL (a for-profit one may use POLLING_VOTING).'),
  description: text('What the campaign is for, in plain words. Needed before submit.'),
  sample_messages: {
    ...texts('1-5 messages like the ones you will send, each naming the brand. Most use cases need two. Replaces the list.'),
    minItems: 1,
    maxItems: 5,
  },
  message_flow: text('How a person agrees to receive the messages. Needed before submit.'),
  help_message: text('The reply to HELP, as declared to the registry'),
  optin_message: text('The opt-in confirmation, as declared to the registry'),
  optout_message: text('The opt-out confirmation, as declared to the registry'),
  declared_help_keywords: texts('Declared to the registry, for example HELP'),
  declared_optin_keywords: texts('Declared to the registry, for example START'),
  declared_optout_keywords: texts('Declared to the registry, for example STOP'),
  embedded_link: flag('Messages carry links; a sample must then hold one. Default false.'),
  embedded_phone: flag('Messages carry phone numbers. Default false.'),
  number_pool: flag('Will use 50 or more numbers. Default false.'),
  age_gated: flag('Default false'),
  direct_lending: flag('About direct lending or loans. Default false.'),
  subscriber_optin: flag('Default true'),
  subscriber_optout: flag('Default true'),
  subscriber_help: flag('Default true'),
  privacy_policy_link: text('URL'),
  terms_and_conditions_link: text('URL'),
  notes: { type: ['string', 'null'], description: 'Internal note, never sent to the registry. Null clears it.' },
} satisfies Fields<CreateCampaignRequest, 'organization_id' | 'brand_id'>;

const REGISTRY_502 =
  'After a 502 the registry gave no clear answer: read the record again and wait several minutes before another submit.';

async function brandFee(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  const { data } = await client.getBrand(s(args, 'id'));
  return feeQuote(await unitPrice(client, data.organization_id, (price) => price.key === 'brand_10dlc'));
}

async function vettingFee(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  if (args.type === 'existing') return 'With type existing this call is free.';
  const { data } = await client.getBrand(s(args, 'id'));
  return feeQuote(
    await unitPrice(
      client,
      data.organization_id,
      // Campaign Verify shares the suffix and has its own price.
      (price) => price.key !== 'campaign_verify' && !!price.product_code?.endsWith('_vetting'),
    ),
  );
}

/** Submitting charges three months of the monthly fee at once, or one month for POLITICAL. */
async function activationFee(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  if (args.appeal_reason !== undefined) return 'With appeal_reason this call is free.';
  const { data } = await client.getCampaign(s(args, 'id'));
  const monthly = await unitPrice(client, data.organization_id, (price) => price.key === 'campaign_10dlc');
  if (monthly === undefined || !data.use_case) return undefined;
  const months = data.use_case === 'POLITICAL' ? 1 : 3;
  return (
    `The activation fee is ${dollars(monthly * months)} (${months} month${months === 1 ? '' : 's'} at ${dollars(monthly)}), ` +
    `then ${dollars(monthly)} a month. Tell the user both amounts.`
  );
}

export const REGISTRATION_RESOURCES: Resource[] = [
  {
    name: 'read_brands',
    title: 'Read 10DLC Brands',
    about: 'Brands: the 10DLC registration of an organization or committee. Text campaigns are registered under one.',
    modes: {
      list: {
        summary: 'Brands with their registration and vetting status, one page at a time.',
        input: { organization_id: orgFilter, ...pageParams },
        run: (client, args) => client.listBrandsPage(bodyOf(args)),
      },
      detail: {
        summary: 'One brand with every field, status, and status_reason.',
        details:
          'status is DRAFT (saved, not submitted), REGISTRATION_PENDING, OK (registered), or REGISTRATION_FAILED ' +
          '(see status_reason).',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getBrand(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_brands',
    title: 'Write 10DLC Brands',
    about: 'Register a brand for 10DLC texting: create a draft, complete it, submit it, then vet it.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a draft brand. Free; nothing reaches the registry until submit.',
        details:
          'Nothing is filled in from the organization profile, so ask the user for the legal details; never guess ' +
          'them. A verified campaign_verify_request_id puts that verification on the brand, so it needs no vet.',
        input: {
          organization_id: orgDefault,
          campaign_verify_request_id: text('A VERIFIED request from read_campaign_verify_requests'),
          ...brandFields,
        } satisfies Fields<CreateBrandRequest>,
        required: ['company_name'],
        run: (client, args) => client.createBrand(bodyOf(args)),
      },
      update: {
        summary: 'Change a brand. Free. Edits to a brand the registry already holds are sent there at once.',
        details:
          'A registered brand (status OK) takes only email, phone, website, notes, test_numbers and seed_numbers; ' +
          'any other field is a 409 BRAND_NOT_EDITABLE and nothing is saved. Read status afterwards.',
        input: { id: idParam, ...brandFields },
        required: ['id'],
        run: (client, args) => client.updateBrand(s(args, 'id'), bodyOf(args)),
      },
      submit: {
        summary: 'Send the brand to the registry.',
        charges: 'Charges the brand registration fee, once per brand; a refusal refunds it.',
        estimate: brandFee,
        details:
          'For a draft, or a REGISTRATION_FAILED brand after correcting it (free when the registry already holds ' +
          'it). charge in the result says what it cost. A 422 BRAND_INCOMPLETE names the missing fields and a 402 ' +
          'means the balance is too low; neither charges. ' + REGISTRY_502 + ' A fee held by that attempt is not taken twice.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.submitBrand(s(args, 'id')),
      },
      vet: {
        summary: 'Vet a registered brand, which raises its sending limits and is needed for political campaigns.',
        charges: 'Charges the vetting fee with type external; type existing is free.',
        estimate: vettingFee,
        details:
          'external orders a paid third-party vetting. existing applies a Campaign Verify token the committee ' +
          'already holds (campaign_verify_token required); committees and PACs are vetted this way. A 409 ' +
          'VETTING_NOT_ELIGIBLE says why this brand cannot be vetted that way (its token may already be on another ' +
          'brand), and charges nothing.',
        input: {
          id: idParam,
          type: choice(['external', 'existing'], 'Which vetting'),
          campaign_verify_token: text('With type existing only. A secret: never repeat it back.'),
        } satisfies Fields<VetBrandRequest> & { id: object },
        required: ['id', 'type'],
        run: (client, args) => client.vetBrand(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'read_campaigns',
    title: 'Read 10DLC Campaigns',
    about: '10DLC campaigns (the carrier registration a text project sends under).',
    modes: {
      list: {
        summary: 'Campaigns with their status. One can send only once sendable is true.',
        input: {
          organization_id: orgFilter,
          brand_id: brandFilter,
          ended: flag('true lists the campaigns that are over instead (deactivated or expired), each with ended_at'),
          ...pageParams,
        } satisfies Fields<ListCampaignsQuery & CursorQuery>,
        run: (client, args) => client.listCampaignsPage(bodyOf(args)),
      },
      detail: {
        summary: 'One campaign with everything declared to the registry, status, status_reason, and sendable.',
        details:
          'status: draft, submitted, pending_approvals (with the registry or carriers), active (registered; sends ' +
          'once sendable is true), failed or rejected (see status_reason), suspended, expired, deleted. registration_status is the ' +
          'progress at the registry and the carriers, in names to show a client. warnings are ' +
          'things the registry may question; they never block a submit.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getCampaign(s(args, 'id')),
      },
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
    name: 'write_campaigns',
    title: 'Write 10DLC Campaigns',
    about: 'Register a 10DLC campaign on a brand: create a draft, complete it, then submit it.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a draft campaign on a brand. Free; nothing reaches the registry until submit.',
        details:
          'The brand must be registered, and a political brand vetted, first. Write sample_messages and message_flow ' +
          'from what the user tells you they send and how people opt in; never invent an opt-in.',
        input: {
          organization_id: text("The brand's organization. Defaults to the key owner."),
          brand_id: text('The brand to register it under'),
          ...campaignFields,
        } satisfies Fields<CreateCampaignRequest>,
        required: ['brand_id', 'name', 'use_case'],
        run: (client, args) => client.createCampaign(bodyOf(args)),
      },
      update: {
        summary: 'Change a campaign. Free. Which fields it takes depends on its status.',
        details:
          'A draft takes every field. A registered campaign in review or refused takes name, sample_messages, ' +
          'message_flow, help_message and embedded_link, sent to the registry at once; an active one only notes and ' +
          'the six reply settings (optout_reply_*, optin_reply_*, optout_keywords, optin_keywords). Any other field ' +
          'is a 409 CAMPAIGN_NOT_EDITABLE.',
        input: {
          id: idParam,
          ...campaignFields,
          ...replySettings,
        } satisfies Fields<UpdateCampaignRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updateCampaign(s(args, 'id'), bodyOf(args)),
      },
      submit: {
        summary: 'Send the campaign to the registry, or appeal a refusal.',
        charges:
          'Charges the activation fee: three months of the campaign fee, or one for POLITICAL; the monthly fee then ' +
          'renews. A refusal and an appeal are free.',
        estimate: activationFee,
        details:
          'For a draft, or a failed campaign after correcting it. A refusal comes back with status failed and ' +
          'status_reason, not as an error. ' + REGISTRY_502 + ' Nothing was charged.',
        input: {
          id: idParam,
          appeal_reason: text('Only for a registered campaign that was refused: why to review it again and what changed. Free.'),
        } satisfies Fields<SubmitCampaignRequest> & { id: object },
        required: ['id'],
        run: (client, args) => {
          const body = bodyOf<SubmitCampaignRequest>(args);
          return client.submitCampaign(s(args, 'id'), body.appeal_reason === undefined ? undefined : body);
        },
      },
    },
  },
];
