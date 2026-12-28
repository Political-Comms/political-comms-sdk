import type {
  AddTagContactsRequest,
  ContactListConsentSource,
  ContactListField,
  ContactListFieldMapping,
  ContactListImportPurpose,
  CreateTagRequest,
  CreateUploadRequest,
  ImportContactListRequest,
  ImportUploadedContactListRequest,
  ListContactListMembersQuery,
  ListContactListsQuery,
  MergeTagMapping,
  PoliticalCommsClient,
  TagActivityEvent,
  TagContactsRequest,
} from '@political-comms/sdk';
import {
  TAG_CONSENT_RULE,
  brandFilter,
  choice,
  idParam,
  orgDefault,
  orgFilter,
  pageParams,
  text,
} from './params.js';
import {
  bodyOf,
  dollars,
  opt,
  optNum,
  refuseArgs,
  s,
  unitPrice,
  type Args,
  type Fields,
  type Resource,
} from './resource.js';

const MAPPED_FIELDS = [
  'phone', 'email', 'first_name', 'last_name', 'address', 'address_line_2', 'city', 'state', 'zip', 'custom',
] satisfies ContactListField[];

/** Cap on CSV text returned to the model in one tool result. */
const DOWNLOAD_MAX_CHARS = 100_000;

const TAG_TRIGGER_WARNING =
  'Tagging a contact into a tag that has live triggers MESSAGES that contact: it enters every started ' +
  'triggered project or campaign listening for the tag (each person at most once). Call read_tags first ' +
  'and read the tag\'s live_triggers. When live_triggers is empty, fire_triggers changes nothing. When it ' +
  'is not, decide fire_triggers deliberately; before sending fire_triggers: true for a contact list or an ' +
  'import, tell the user which live triggers will message those contacts and get their explicit yes, and ' +
  'only then pass confirm: true.';

type UploadFields = Omit<CreateUploadRequest, 'purpose' | 'content_type'> & Partial<Pick<CreateUploadRequest, 'content_type'>>;

function createTagRequest(args: Args): CreateTagRequest {
  const organization_id = opt(args, 'organization_id');
  if ((args.name === undefined) === (args.activity_event === undefined)) {
    throw new Error('write_tags create takes exactly one of name or activity_event.');
  }
  if (args.name !== undefined) {
    refuseArgs(args, ['within_days'], 'Only an activity tag has a window');
    return { name: s(args, 'name'), organization_id };
  }
  return {
    activity_event: s(args, 'activity_event') as TagActivityEvent,
    within_days: optNum(args, 'within_days'),
    organization_id,
  };
}

function tagContactsRequest(args: Args): AddTagContactsRequest {
  const source: TagContactsRequest =
    args.contact_list_id === undefined
      ? { identifiers: args.identifiers as string[] }
      : { contact_list_id: s(args, 'contact_list_id') };
  return args.fire_triggers === undefined ? source : { ...source, fire_triggers: args.fire_triggers === true };
}

/** A tag id addresses one tag; a name finds or creates one, so exactly one must be given. */
async function addTagContacts(client: PoliticalCommsClient, args: Args) {
  if ((args.id === undefined) === (args.name === undefined)) {
    throw new Error('write_tags add_contacts takes exactly one of id or name.');
  }
  if ((args.identifiers === undefined) === (args.contact_list_id === undefined)) {
    throw new Error('write_tags add_contacts takes exactly one of identifiers or contact_list_id.');
  }
  const source = tagContactsRequest(args);
  if (args.id !== undefined) return client.addTagContacts(s(args, 'id'), source);
  return client.tagContacts({ ...source, name: s(args, 'name'), organization_id: opt(args, 'organization_id') });
}

function importListRequest(args: Args): ImportContactListRequest | ImportUploadedContactListRequest {
  if ((args.source_url === undefined) === (args.upload_id === undefined)) {
    throw new Error('write_contact_lists import takes exactly one of source_url or upload_id.');
  }
  const source =
    args.upload_id === undefined ? { source_url: s(args, 'source_url') } : { upload_id: s(args, 'upload_id') };
  return {
    ...source,
    list_name: s(args, 'list_name'),
    organization_id: opt(args, 'organization_id'),
    brand_id: opt(args, 'brand_id'),
    purpose: opt(args, 'purpose') as ContactListImportPurpose | undefined,
    phone_column: opt(args, 'phone_column'),
    email_column: opt(args, 'email_column'),
    merge_tags: args.merge_tags as MergeTagMapping | undefined,
    field_mapping: args.field_mapping as ContactListFieldMapping[] | undefined,
    ...(args.consent_source === undefined
      ? {}
      : {
          consent: {
            source: s(args, 'consent_source') as ContactListConsentSource,
            ...(args.consent_note === undefined ? {} : { note: s(args, 'consent_note') }),
          },
        }),
    email_domain_id: opt(args, 'email_domain_id'),
    ...(args.acquired === undefined ? {} : { acquired: args.acquired === true }),
    tag_ids: args.tag_ids as string[] | undefined,
    tag_names: args.tag_names as string[] | undefined,
    tags_column: opt(args, 'tags_column'),
    ...(args.fire_triggers === undefined ? {} : { fire_triggers: args.fire_triggers === true }),
  };
}

/** An upper bound: numbers checked by an earlier analysis are not charged again. */
async function analysisCost(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  const { data } = await client.getContactList(s(args, 'id'));
  const price = await unitPrice(client, data.organization_id, (row) => row.key === 'number_lookup');
  if (price === undefined || data.stats === undefined) return undefined;
  return (
    `At most ${dollars(price * data.stats.total)}: ${data.stats.total.toLocaleString('en-US')} numbers at ` +
    `${dollars(price)} each. Tell the user that amount.`
  );
}

export const CONTACTS_RESOURCES: Resource[] = [
  {
    name: 'read_contact_lists',
    title: 'Read Contact Lists',
    about: 'Contact lists: the phones and email addresses a send reaches.',
    modes: {
      list: {
        summary: 'Lists, each with its channels (text, email), one page at a time.',
        input: {
          organization_id: orgFilter,
          brand_id: brandFilter,
          channel: {
            type: 'string',
            enum: ['text', 'email', 'all'],
            description: 'text (the default) lists the lists that hold phone numbers, email the ones that hold addresses, all both.',
          },
          ...pageParams,
        } satisfies Fields<ListContactListsQuery>,
        run: (client, args) => client.listContactListsPage(bodyOf(args)),
      },
      detail: {
        summary: 'One list: merge tags, import progress, email side status and counts, and analysis results.',
        details:
          'import is the phone side and email the email side. When import.status or email.status is failed, ' +
          "that side's error ({ code, message }, null otherwise) says why; the message is safe to show the user.",
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getContactList(s(args, 'id')),
      },
      members: {
        summary: 'The people on one list, with their merge fields and whether each has opted out, one page at a time.',
        details: 'Personal data: read it only when the user needs it. A 410 LIST_ARCHIVED means the contacts were removed 12 months after upload.',
        input: {
          id: idParam,
          channel: {
            type: 'string',
            enum: ['text', 'email'],
            description: 'Which side to read. Defaults to the phone numbers, or the emails of an email-only list.',
          },
          ...pageParams,
        } satisfies Fields<ListContactListMembersQuery> & { id: object },
        required: ['id'],
        run: (client, args) => client.listContactListMembers(s(args, 'id'), bodyOf(args)),
      },
      download: {
        summary: 'One list as CSV text.',
        details:
          '`type` is `original` (phone number, original row, custom fields) or `analyzed` (adds phone type, ' +
          'carrier, mobile, opted-out, city, state; a 409 `ANALYSIS_NOT_COMPLETE` until the detail view shows ' +
          `\`analysis.status\` \`complete\`). Output is truncated at ${DOWNLOAD_MAX_CHARS.toLocaleString('en-US')} ` +
          'characters with a note; for a full file use the `downloads` URLs from the detail view with your API key.',
        input: {
          id: idParam,
          type: { type: 'string', enum: ['original', 'analyzed'], description: 'Which file to download.' },
        },
        required: ['id', 'type'],
        run: async (client, args) => {
          const csv = await client.downloadContactList(s(args, 'id'), s(args, 'type') as 'original' | 'analyzed');
          return csv.length > DOWNLOAD_MAX_CHARS
            ? `${csv.slice(0, DOWNLOAD_MAX_CHARS)}\n[truncated: showing the first ${DOWNLOAD_MAX_CHARS} of ${csv.length} characters; fetch the full file from the downloads URL on read_contact_lists view detail]`
            : csv;
        },
      },
    },
  },
  {
    name: 'write_contact_lists',
    title: 'Write Contact Lists',
    about: 'Bring contacts in. This changes who a project or email campaign reaches.',
    write: { destructive: false },
    modes: {
      import: {
        summary: 'Import a CSV as a new list of phones, emails, or both, or as a do-not-contact file.',
        charges:
          'The import itself sends nothing, but with fire_triggers: true every contact entered into a live ' +
          'trigger is sent a charged message.',
        details:
          'Give source_url, which the server fetches over https (50 MB cap), or the upload_id of a file sent with ' +
          'create_upload. Name phone_column, email_column, or both (or map every column with field_mapping); ' +
          'there is no automatic email column detection. consent_source is optional and allowed only for an ' +
          'audience list with an email column. With merge_tags, phones map only the named columns while emails ' +
          'also map every remaining column. purpose do_not_contact turns phones into an opt-out list and emails ' +
          'into unsubscribes, and returns no list_id. An audience import can tag every contact with tag_ids or ' +
          'tag_names, or per row with tags_column. ' + TAG_TRIGGER_WARNING + ' fire_triggers defaults to false ' +
          'here. Poll read_contact_lists with the list id: import is the phone side and email.status is the ' +
          'email side.',
        input: {
          source_url: { type: 'string', description: 'https URL of the CSV file. Omit when upload_id is set.' },
          upload_id: text('The id from create_upload, once the file was sent. Omit when source_url is set.'),
          list_name: { type: 'string', description: 'Name for the new list, 1-255 characters.' },
          organization_id: { type: 'string', description: 'Target organization. Defaults to the key owner.' },
          brand_id: { type: 'string', description: 'Scope the list to this brand.' },
          purpose: {
            type: 'string',
            enum: ['audience', 'do_not_contact'],
            description: 'audience (the default) makes a list you can send to; do_not_contact makes opt-outs and unsubscribes.',
          },
          phone_column: { type: 'string', description: 'CSV column that holds the phone number.' },
          email_column: { type: 'string', description: 'CSV column that holds the email address.' },
          merge_tags: {
            type: 'object',
            description:
              'Maps CSV columns to merge fields: first_name, last_name, address, address_line_2, city, ' +
              'state, zip (each a CSV column name), and custom_fields [{ csv_column, merge_tag }]. Omit ' +
              'it and every other column gets a merge tag automatically; with it, emails still map every remaining column by default name.',
          },
          field_mapping: {
            type: 'array',
            minItems: 1,
            description:
              'Which column fills which field, instead of phone_column, email_column and merge_tags. Map phone, email, ' +
              'or both; each column and each field once.',
            items: {
              type: 'object',
              properties: {
                column: text("The column's header in the file"),
                field: { type: 'string', enum: MAPPED_FIELDS },
                name: text('With field custom only: its merge tag'),
              },
              required: ['column', 'field'],
              additionalProperties: false,
            },
          },
          consent_source: {
            type: 'string',
            description:
              'How the people in this file agreed to hear from you. Optional; allowed only for an audience list with an email column, refused otherwise.',
            enum: ['donation_form', 'petition', 'signup_form', 'event', 'purchased', 'rented', 'other'],
          },
          consent_note: { type: 'string', description: 'Optional detail about the consent, up to 1000 characters.' },
          email_domain_id: {
            type: 'string',
            description: 'Scope the emails to one sending domain. Omit for the whole organization.',
          },
          acquired: { type: 'boolean', description: 'Optional, default false. The emails were purchased or rented; the list is sent more gradually.' },
          tag_ids: {
            type: 'array',
            items: { type: 'string' },
            maxItems: 20,
            description: 'Audience imports only. Manual tag IDs put on every imported phone and email.',
          },
          tag_names: {
            type: 'array',
            items: { type: 'string' },
            maxItems: 20,
            description: 'Audience imports only. Tag names put on every imported contact; missing tags are created.',
          },
          tags_column: {
            type: 'string',
            description:
              'Audience imports only. A CSV header whose cells hold tag names separated by commas, semicolons, or pipes. ' +
              'New tags are created; more than 100 new tags fails the import.',
          },
          fire_triggers: {
            type: 'boolean',
            description:
              'Default false. True enters the contacts this import newly tags into those tags\' live_triggers, ' +
              'which messages them. Ask the user before passing true.',
          },
        },
        required: ['list_name'],
        run: (client, args) => client.importContactList(importListRequest(args)),
      },
      create_upload: {
        summary: 'Get a one-time URL to send a CSV from this machine, for a file with no public URL. Free.',
        details:
          'Send the bytes to upload.url with upload.method and every header in upload.headers, unchanged and without ' +
          'the API key, within 15 minutes; then import with the id as upload_id within the hour. The URL is a ' +
          'secret and works once, for a file of exactly size_bytes.',
        input: {
          filename: text("The file's name"),
          content_type: choice(
            ['text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain'],
            'Defaults to text/csv',
          ),
          size_bytes: { type: 'integer', minimum: 1, maximum: 524_288_000, description: 'The exact size of the file' },
          organization_id: { type: 'string', description: 'The same organization as the import. Defaults to the key owner.' },
        },
        required: ['filename', 'size_bytes'],
        run: (client, args) =>
          client.createUpload({ purpose: 'contact_file', content_type: 'text/csv', ...bodyOf<UploadFields>(args) }),
      },
      analyze: {
        summary: 'Check the phone type and carrier of every number on a list, so a send can skip landlines.',
        charges: 'Charges per number checked.',
        estimate: analysisCost,
        details:
          'Runs in the background: poll read_contact_lists until analysis.status is complete, then use view download ' +
          'with type analyzed. No project can be created on or scheduled with the list until then. cost_cents in the ' +
          'result is the charge; nothing left to check costs 0.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.analyzeContactList(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_tags',
    title: 'Read Tags',
    about: 'Contact tags of one organization. A tag labels a phone number or email address.',
    modes: {
      list: {
        summary:
          'Tags sorted by name, one page at a time. kind manual: members are added with write_tags add_contacts (member_count ' +
          'is capped at 10000, see member_count_capped). kind activity: applies by itself while true ' +
          '(activity_event donated, clicked, responded, or sent, within the last within_days days or ever) and ' +
          'has no member_count. Use the ids in a project\'s tag_ids, require_tag_ids, and suppression_tag_ids, or ' +
          'in a tag trigger. live_triggers lists the started triggered projects (channel text) and email ' +
          'campaigns (channel email) listening for the tag: tagging contacts into such a tag messages them, so ' +
          'read it before write_tags add_contacts or an import that tags.',
        input: { organization_id: orgDefault, ...pageParams },
        run: (client, args) => client.listTagsPage(bodyOf(args)),
      },
    },
  },
  {
    name: 'write_tags',
    title: 'Write Tags',
    about: 'Create and rename contact tags, and put a manual tag on contacts.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Create a manual tag by name, or an activity tag by activity_event (exactly one of the two). Tags nobody.',
        details:
          'Creating an activity tag that already exists returns it. A 409 TAG_NAME_TAKEN means the ' +
          'organization already has that name (ignoring case). A tag changes a send only once a project uses it.',
        input: {
          name: { type: 'string', description: 'Manual tag name, 1-64 characters. Omit for an activity tag.' },
          activity_event: {
            type: 'string',
            enum: ['donated', 'clicked', 'responded', 'sent'],
            description: 'Activity tag event. Omit for a manual tag.',
          },
          within_days: { type: 'number', minimum: 1, maximum: 365, description: 'Activity tags only. Omit for ever.' },
          organization_id: orgDefault,
        },
        run: (client, args) => client.createTag(createTagRequest(args)),
      },
      update: {
        summary: 'Rename a manual tag.',
        details:
          'Activity tags are named by their rule (400 TAG_NOT_MANUAL). A 409 TAG_NAME_TAKEN means the ' +
          'organization already has that name.',
        input: { id: idParam, name: { type: 'string', description: 'New name, 1-64 characters.' } },
        required: ['id', 'name'],
        run: (client, args) => client.renameTag(s(args, 'id'), { name: s(args, 'name') }),
      },
      add_contacts: {
        summary:
          'Put a manual tag on contacts: exactly one of id or name, and exactly one of identifiers or ' +
          'contact_list_id. MESSAGES them when the tag has live_triggers and fire_triggers is on.',
        charges: 'Tagging is free, but every contact entered into a live trigger is sent a charged message.',
        details:
          'A name is matched ignoring case, and when the organization has no tag with that name this call ' +
          'CREATES it: call read_tags first and pass a name exactly as listed, so a variant spelling does not ' +
          'create a near-duplicate tag. The result then carries the tag (use tag.id in a project) and created: ' +
          'true means this call made a new tag; if you did not intend that, tell the user. Contacts are ' +
          'identifiers (up to 10000 US phone numbers in any common format or email addresses) or ' +
          'contact_list_id (every active phone and subscribed address on that list). identifiers return added ' +
          'and invalid counts. contact_list_id runs in the background: the result is queued: true and a job_id, ' +
          'with no counts (there is no job status tool). Tell the user the tagging is in progress, never that ' +
          "zero were added; the outcome shows as the tag's member_count in read_tags once the job finishes. " +
          'This changes who a project using the tag reaches. ' + TAG_CONSENT_RULE + ' ' + TAG_TRIGGER_WARNING +
          ' fire_triggers defaults to true for identifiers and false for contact_list_id; with live triggers ' +
          'the result carries triggers.entered. A 409 TAG_BUSY means an import is writing the same contacts; ' +
          'retry in about a minute.',
        input: {
          id: { type: 'string', description: 'Tag ID (from read_tags). Omit when name is set.' },
          name: {
            type: 'string',
            description:
              'Tag name, 1-64 characters, instead of id. Creates the tag when none has this name (ignoring case).',
          },
          organization_id: {
            type: 'string',
            description: 'With name only: the organization whose tag to use. Defaults to the key owner.',
          },
          identifiers: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 10000,
            description: 'Phone numbers or email addresses. Omit when contact_list_id is set.',
          },
          contact_list_id: { type: 'string', description: 'Tag everyone on this list. Omit when identifiers is set.' },
          fire_triggers: {
            type: 'boolean',
            description:
              'Whether newly tagged contacts enter the tag\'s live_triggers (which messages them). Default true ' +
              'for identifiers, false for contact_list_id. Ask the user before passing true with contact_list_id.',
          },
        },
        run: addTagContacts,
      },
    },
  },
];
