import type {
  CreatePhoneNumberRequest,
  ListAvailablePhoneNumbersQuery,
  ListPhoneNumbersQuery,
  PhoneNumberChannel,
  PhoneNumberOwnerType,
  UpdatePhoneNumberRequest,
} from '@political-comms/sdk';
import { brandFilter, campaignFilter, choice, idParam, orgFilter, pageParams, replySettings, text, texts } from './params.js';
import { bodyOf, s, type Fields, type Resource } from './resource.js';

const CHANNELS = ['10dlc', 'toll-free', 'short-code', 'rcs'] satisfies PhoneNumberChannel[];
const OWNER_TYPES = ['campaign', 'toll_free_registration', 'short_code', 'unassigned'] satisfies PhoneNumberOwnerType[];

export const NUMBER_RESOURCES: Resource[] = [
  {
    name: 'read_phone_numbers',
    title: 'Read Phone Numbers',
    about: 'The numbers an organization sends from.',
    modes: {
      list: {
        summary:
          'Numbers with their channel and the campaign or toll-free verification each belongs to, one page at a ' +
          'time. Use the ids in phone_number_ids.',
        input: {
          organization_id: orgFilter,
          brand_id: brandFilter,
          campaign_id: campaignFilter,
          channel: choice(CHANNELS, 'Filter by channel'),
          owner_type: choice(OWNER_TYPES, 'Filter by what the number is assigned to'),
          ...pageParams,
        } satisfies Fields<ListPhoneNumbersQuery>,
        run: (client, args) => client.listPhoneNumbersPage(bodyOf(args)),
      },
      detail: {
        summary: 'One number, with its sharing and whether it is parked.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getPhoneNumber(s(args, 'id')),
      },
      available: {
        summary: 'Numbers you can buy now with write_phone_numbers. Another buyer can take one at any moment.',
        details: 'The monthly rate is in read_billing view prices. Limited to 100 searches a minute.',
        input: {
          type: choice(['local', 'toll_free'], 'local (default) goes on a 10DLC campaign; toll_free is verified on its own'),
          area_code: text('Three digits, such as 512, or a toll-free prefix such as 833'),
          state: text('Two-letter state code'),
          city: text('City'),
          contains: text('Digits the number must contain, up to 7'),
          limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Most numbers to return, default 20' },
        } satisfies Fields<ListAvailablePhoneNumbersQuery>,
        run: (client, args) => client.listAvailablePhoneNumbers(bodyOf(args)),
      },
    },
  },
  {
    name: 'write_phone_numbers',
    title: 'Write Phone Numbers',
    about: 'Buy sending numbers, or change one.',
    write: { destructive: true },
    modes: {
      buy: {
        summary: 'Buy 1 to 25 numbers from read_phone_numbers view available.',
        charges: 'Charges the rest of this month from the balance, then the monthly rate renews by itself.',
        details:
          'Local numbers need campaign_id (a campaign that is sendable); toll-free numbers take none. The order is ' +
          'all or nothing. After a timeout, list the numbers first: ordering one you already have is a 409, not a ' +
          'second purchase.',
        input: {
          numbers: { ...texts('Numbers in E.164 form'), minItems: 1, maxItems: 25 },
          campaign_id: text('The 10DLC campaign that takes local numbers'),
          organization_id: text('The organization that takes toll-free numbers. Not sent with campaign_id.'),
        } satisfies Fields<CreatePhoneNumberRequest>,
        required: ['numbers'],
        run: (client, args) => client.createPhoneNumber(bodyOf(args)),
      },
      update: {
        summary: 'Change the note, sharing or short code replies, or put a parked number back into use.',
        charges: 'Putting a parked number back into use charges the rest of this month.',
        details:
          'shares replaces the whole list: an organization left out loses the number and its projects on it pause. ' +
          'campaign_id is for a parked 10DLC number, parked false for a parked toll-free number. The six reply ' +
          'settings (optout_reply_*, optin_reply_*, optout_keywords, optin_keywords) are for short codes only.',
        input: {
          id: idParam,
          description: { type: ['string', 'null'], maxLength: 100, description: 'Your note; null clears it' },
          campaign_id: text('For a parked 10DLC number: the campaign that takes it'),
          parked: { type: 'boolean', enum: [false], description: 'For a parked toll-free number' },
          shares: {
            type: 'array',
            maxItems: 100,
            description: 'Every sub-organization the number is shared with after this call',
            items: {
              type: 'object',
              properties: { organization_id: { type: 'string' }, nickname: { type: 'string' } },
              required: ['organization_id', 'nickname'],
              additionalProperties: false,
            },
          },
          ...replySettings,
        } satisfies Fields<UpdatePhoneNumberRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updatePhoneNumber(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'read_tracking_domains',
    title: 'Read Tracking Domains',
    about: 'Link domains: the host of the short links in a message.',
    modes: {
      list: {
        summary:
          'Active domains with source (own, or inherited from a parent organization) and health, the daily carrier ' +
          'check, one page at a time. Use an id as link_tracking_domain_id.',
        input: { organization_id: orgFilter, ...pageParams },
        run: (client, args) => client.listTrackingDomainsPage(bodyOf(args)),
      },
    },
  },
];
