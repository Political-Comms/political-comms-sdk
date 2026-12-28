import type {
  CreateOptOutGroupRequest,
  CreateOptOutRequest,
  ListOptOutGroupsQuery,
  ListOptOutsQuery,
  UpdateOptOutGroupRequest,
} from '@political-comms/sdk';
import { idParam, pageParams, text } from './params.js';
import { bodyOf, s, type Fields, type Resource } from './resource.js';

export const OPT_OUT_RESOURCES: Resource[] = [
  {
    name: 'read_opt_outs',
    title: 'Read Opt-Outs',
    about: 'Phone numbers your senders may not text, and the groups of senders that share opt-outs.',
    modes: {
      list: {
        summary: 'Opt-outs, one page at a time. With phone, an empty page means none of your lists blocks it.',
        input: {
          phone: text('Only this number: E.164 or ten US digits'),
          brand_id: text('Opt-outs that block this 10DLC brand'),
          toll_free_verification_id: text('Opt-outs that block this toll-free registration'),
          phone_number_id: text('Opt-outs that block a send from this number'),
          organization_id: text('Only this organization. Defaults to yours and every sub-organization.'),
          ...pageParams,
        } satisfies Fields<ListOptOutsQuery>,
        run: (client, args) => client.listOptOuts(bodyOf(args)),
      },
      groups: {
        summary: 'Opt-out groups with their members.',
        input: {
          organization_id: text('A sub-organization to read. Defaults to the key owner.'),
          ...pageParams,
        } satisfies Fields<ListOptOutGroupsQuery>,
        run: (client, args) => client.listOptOutGroups(bodyOf(args)),
      },
    },
  },
  {
    name: 'write_opt_outs',
    title: 'Write Opt-Outs',
    about: 'Record opt-outs and manage opt-out groups. Free.',
    write: { destructive: true },
    modes: {
      add: {
        summary: 'Record that a person asked not to be texted. No message is sent to them.',
        details:
          'Send phone with exactly one of brand_id, toll_free_verification_id or phone_number_id (a short code), or ' +
          'conversation_id alone. Safe to repeat. Texts already queued, up to about two minutes of them, can still go.',
        input: {
          phone: text('E.164 or ten US digits'),
          brand_id: text('The 10DLC brand'),
          toll_free_verification_id: text('The toll-free registration'),
          phone_number_id: text('A short code'),
          conversation_id: text('Opts out the person in this conversation; send it alone'),
        } satisfies Fields<CreateOptOutRequest>,
        run: (client, args) => client.createOptOut(bodyOf(args)),
      },
      create_group: {
        summary: 'Create an empty group; add senders with update_group.',
        input: {
          name: text('Unique within the organization'),
          organization_id: text('Defaults to the key owner'),
        } satisfies Fields<CreateOptOutGroupRequest>,
        required: ['name'],
        run: (client, args) => client.createOptOutGroup(bodyOf(args)),
      },
      update_group: {
        summary: 'Rename a group or replace its members.',
        details: 'members is the whole set: a sender left out stops sharing opt-outs at once, and [] empties the group.',
        input: {
          id: idParam,
          name: text('The new name'),
          members: {
            type: 'array',
            maxItems: 200,
            description: 'Every sender the group should hold after this call',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['brand', 'toll_free', 'short_code'] },
                id: { type: 'string', description: 'Brand, toll-free verification or short code number id' },
              },
              required: ['kind', 'id'],
              additionalProperties: false,
            },
          },
        } satisfies Fields<UpdateOptOutGroupRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updateOptOutGroup(s(args, 'id'), bodyOf(args)),
      },
    },
  },
];
