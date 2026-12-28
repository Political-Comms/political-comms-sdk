import type {
  CreateEmailSegmentRequest,
  CreateSegmentRequest,
  CreateTextSegmentRequest,
  ListPeopleQuery,
  ListSegmentsQuery,
  PreviewSegmentRequest,
  UpdateSegmentRequest,
} from '@political-comms/sdk';
import { choice, flag, idParam, orgDefault, orgFilter, pageParams, text } from './params.js';
import { bodyOf, s, type Args, type Fields, type Resource } from './resource.js';

const rulesParam = {
  type: 'object',
  description:
    'Who is in the segment. For channel text: { operations: [{ type, mode, ... }] }, applied in order, mode add, ' +
    'subtract or intersect. type project_delivered, project_clicks, project_responses, project_no_responses or ' +
    'project_failed takes project_id or all_projects: true; list_all takes source_list_id; random_sample ' +
    'source_list_id and sample_size or sample_percentage; list_area_codes source_list_id and area_codes; ' +
    'list_carriers source_list_id and carriers (att, verizon, tmobile, other, unknown); list_combine (on any) and ' +
    'list_intersect (on all) list_ids. For channel email: { combinator: "and" or "or", rules: [...] }, where a rule ' +
    'is { type, operator, ... } or a nested group. type source_list takes in or not_in and list_ids; field takes ' +
    'equals, not_equals, contains, in, is_empty or is_not_empty with field and value or values; consent_source in or ' +
    'not_in with values; added_at before or after with date, within_days or not_within_days with days; engagement ' +
    'opened, not_opened, clicked, not_clicked, sent or not_sent with within_days, campaign_id or both; ' +
    'donation_total and donation_amount gte or lte with amount; donation_count gte or lte with count; ' +
    'donation_recurring is or is_not; donation_recency within_days or not_within_days with days; donation_attribute ' +
    'equals, contains, in or is_empty with field (such as refcode) and value; split takes from and to in percent, ' +
    'and no operator.',
} as const;

const channelParam = choice(['text', 'email'], 'text for phone numbers, email for addresses');

const textScopeFields = {
  brand_id: text('Text only: the brand it is for. Send at most one of the three.'),
  toll_free_verification_id: text('Text only: the toll-free verification it is for'),
  short_code_id: text('Text only: the short code it is for'),
};

/** Text and email segments are each strict in the API; naming the field here beats its 400. */
function segmentRequest(args: Args): CreateSegmentRequest {
  const wrong =
    args.channel === 'text' ? ['email_domain_id', 'auto_refresh'] : Object.keys(textScopeFields);
  const sent = wrong.filter((field) => args[field] !== undefined);
  if (sent.length > 0) throw new Error(`A segment with channel ${s(args, 'channel')} does not take ${sent.join(', ')}.`);
  return bodyOf<CreateTextSegmentRequest | CreateEmailSegmentRequest>(args);
}

export const AUDIENCE_RESOURCES: Resource[] = [
  {
    name: 'read_people',
    title: 'Read People',
    about: 'One person your organization has contacted or tagged. Personal data: look someone up only when the user asks.',
    modes: {
      list: {
        summary:
          'Look a person up by exactly one of phone and email: name, lists, tags, last activity, and opt-outs. There ' +
          'is no way to list everyone.',
        details:
          'The match is exact. An empty page means no record; being on a list is not enough. The same person can ' +
          'have one record per channel.',
        input: {
          phone: text('E.164, such as +12025550123'),
          email: text('Email address'),
          organization_id: orgDefault,
          ...pageParams,
        } satisfies Fields<ListPeopleQuery>,
        run: (client, args) => {
          if ((args.phone === undefined) === (args.email === undefined)) {
            throw new Error('read_people takes exactly one of phone or email.');
          }
          return client.listPeople(bodyOf(args));
        },
      },
      timeline: {
        summary: 'Texts and emails between one person and their organization, newest first, one page at a time.',
        details: 'id is the person id from the lookup. It covers 180 days of texts and 4 years of emails.',
        input: { id: idParam, ...pageParams },
        required: ['id'],
        run: (client, args) => client.listPersonTimeline(s(args, 'id'), bodyOf(args)),
      },
    },
  },
  {
    name: 'read_segments',
    title: 'Read Segments',
    about: 'Segments: contact lists built from rules, such as everyone who clicked a link in the last project.',
    modes: {
      list: {
        summary: 'Segments, newest first, one page at a time.',
        input: {
          channel: channelParam,
          organization_id: orgFilter,
          ...pageParams,
        } satisfies Fields<ListSegmentsQuery>,
        run: (client, args) => client.listSegments(bodyOf(args)),
      },
      detail: {
        summary: 'One segment with its rules, count and status. It can be sent to once status is ready.',
        details: "Use a text segment's id in a project's contact_list_ids, and an email segment's as segment_id.",
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getSegment(s(args, 'id')),
      },
      preview: {
        summary: 'Count who a set of rules matches, without saving anything. Free.',
        details: 'count is null when counting took too long, and an email count stops at 500,000 (capped).',
        input: {
          channel: channelParam,
          rules: rulesParam,
          organization_id: orgDefault,
          ...textScopeFields,
        } satisfies Fields<PreviewSegmentRequest>,
        required: ['channel', 'rules'],
        run: (client, args) => client.previewSegment(segmentRequest(args)),
      },
    },
  },
  {
    name: 'write_segments',
    title: 'Write Segments',
    about: 'Build and change segments. Free, and nothing is sent.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a segment and build it in the background. Poll read_segments until it is ready.',
        details:
          'Use read_segments view preview first: a text segment nobody matches fails, and its rules cannot change ' +
          'afterwards. An email segment needs email turned on for the organization.',
        input: {
          channel: channelParam,
          name: text('Segment name'),
          rules: rulesParam,
          organization_id: orgDefault,
          ...textScopeFields,
          email_domain_id: { type: ['string', 'null'], description: 'Email only: let only this sending domain use it' },
          auto_refresh: flag('Email only: rebuild it every night'),
        } satisfies Fields<CreateSegmentRequest>,
        required: ['channel', 'name', 'rules'],
        run: (client, args) => client.createSegment(segmentRequest(args)),
      },
      update: {
        summary: 'Rename a segment, or change the rules of an email segment, which rebuilds it.',
        details: 'A text segment is built once, so only its name can change.',
        input: {
          id: idParam,
          name: text('Segment name'),
          rules: rulesParam,
          auto_refresh: flag('Email only: rebuild it every night'),
        } satisfies Fields<UpdateSegmentRequest> & { id: object },
        required: ['id'],
        run: (client, args) => client.updateSegment(s(args, 'id'), bodyOf(args)),
      },
    },
  },
];
