import type {
  ContactCardPhone,
  CreateTextTemplateRequest,
  ImportMediaRequest,
  ListTextTemplatesQuery,
  TextTemplateType,
  UpdateTextTemplateRequest,
} from '@political-comms/sdk';
import { brandFilter, choice, idParam, orgDefault, orgFilter, pageParams, searchParam, text } from './params.js';
import { bodyOf, opt, s, type Fields, type Resource } from './resource.js';

const TEMPLATE_TYPES = ['broadcast', 'survey_question', 'survey'] satisfies TextTemplateType[];

const templateFields = {
  name: text('Unique for its organization and type'),
  description: { type: ['string', 'null'], description: 'A note about when to use it' },
  content: {
    type: 'object',
    description:
      'The script, in the shape its type takes. broadcast: { message_text, protocol (sms or mms), media_urls }. ' +
      'survey_question: { question_type (intro, multiple_choice, open_ended, outro), question_text, message_type, ' +
      'media_urls, response_options: [{ value (the digit), label }], is_required }. survey: { questions: [the ' +
      'survey_question fields plus sequence (1..N), next_sequence on an option, and no_match_sequence] }, starting ' +
      'with an intro. media_urls are the url values in read_media.',
  },
} satisfies Fields<UpdateTextTemplateRequest>;

export const CONTENT_RESOURCES: Resource[] = [
  {
    name: 'read_media',
    title: 'Read Media',
    about: 'The media library: images, videos, contact cards, PDFs and calendar invites.',
    modes: {
      list: {
        summary: 'Files with their status and url, one page at a time.',
        input: { organization_id: orgFilter, brand_id: brandFilter, ...pageParams },
        run: (client, args) => client.listMediaPage(bodyOf(args)),
      },
      detail: {
        summary: 'One file. It can be sent once status is ready.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getMedia(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_media',
    title: 'Write Media',
    about:
      "Add a file to the media library. Free. Put the result's id (media_id) in media_ids when sending " +
      '(write_projects create, write_conversations reply). A contact card or calendar invite is ready immediately.',
    write: { destructive: false },
    modes: {
      import: {
        summary: 'Import an image, video, contact card, PDF or calendar invite from an https URL.',
        details:
          'Runs in the background: poll read_media with the id until status is ready. Images are JPEG, PNG or GIF, ' +
          'videos MP4 or 3GPP; each file at most 600 KB. With usage email_asset: JPEG, PNG, GIF or WebP, at most 5 MB.',
        input: {
          source_url: text('https URL of the file'),
          name: text('Name in the library'),
          usage: choice(['mms', 'email_asset'], 'email_asset for an image an email uses. Defaults to mms.'),
          organization_id: orgDefault,
          brand_id: text('Optional brand to scope the file to.'),
        } satisfies Fields<ImportMediaRequest>,
        required: ['source_url'],
        run: (client, args) => client.importMedia(bodyOf(args)),
      },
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
    name: 'read_text_templates',
    title: 'Read Text Templates',
    about: 'Saved scripts: single texts, survey questions and whole surveys.',
    modes: {
      list: {
        summary: "One organization's templates, newest first, one page at a time.",
        input: {
          type: choice(TEMPLATE_TYPES, 'Filter by type'),
          search: searchParam,
          organization_id: orgDefault,
          ...pageParams,
        } satisfies Fields<ListTextTemplatesQuery>,
        run: (client, args) => client.listTextTemplates(bodyOf(args)),
      },
      detail: {
        summary: 'One template with its content.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getTextTemplate(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_text_templates',
    title: 'Write Text Templates',
    about: 'Save and change scripts in the template library. Free, and nothing is sent.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a script.',
        details:
          'A text is at most 10 SMS parts, or 1,500 characters for mms. A 409 CONFLICT means a template of the same ' +
          'type has that name.',
        input: {
          type: choice(TEMPLATE_TYPES, 'Decides the shape of content. It never changes.'),
          ...templateFields,
          organization_id: orgDefault,
        } satisfies Fields<CreateTextTemplateRequest>,
        required: ['type', 'name', 'content'],
        run: (client, args) => client.createTextTemplate(bodyOf(args)),
      },
      update: {
        summary: 'Rename a script or change it. content replaces the whole stored content, so send all of it.',
        input: { id: idParam, ...templateFields },
        required: ['id'],
        run: (client, args) => client.updateTextTemplate(s(args, 'id'), bodyOf(args)),
      },
    },
  },
];
