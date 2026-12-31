import type {
  CampaignVerifyCommitteeType,
  CampaignVerifyRequestStatus,
  CreateCampaignVerifyDraftRequest,
  CreateCampaignVerifyRequestRequest,
  CreateTollFreeVerificationRequest,
  ImportCampaignVerifyRequest,
  ListCampaignVerifyRequestsQuery,
  ListTollFreeVerificationsQuery,
  PoliticalCommsClient,
  TollFreeMessageVolume,
  TollFreeUseCase,
  TollFreeVerificationStatus,
  UpdateCampaignVerifyRequestRequest,
  UpdateTollFreeVerificationRequest,
} from '@political-comms/sdk';
import { choice, flag, idParam, orgDefault, orgFilter, pageParams, text, texts } from './params.js';
import { bodyOf, feeQuote, nullable, s, unitPrice, type Args, type Fields, type Resource } from './resource.js';

const VERIFY_STATUSES = [
  'DRAFT', 'REQUESTED', 'IN_REVIEW', 'APPROVED', 'PIN_SENT', 'VERIFIED', 'REJECTED', 'WITHDRAWN', 'EXPIRED',
] satisfies CampaignVerifyRequestStatus[];

const COMMITTEE_TYPES = [
  'C', 'D', 'E', 'H', 'I', 'N', 'O', 'P', 'Q', 'S', 'U', 'V', 'W', 'X', 'Y', 'Z', 'CA', 'PA', 'OT', 'BA', 'PT',
] satisfies CampaignVerifyCommitteeType[];

const TOLL_FREE_STATUSES = ['draft', 'In Progress', 'Verified', 'Rejected'] satisfies TollFreeVerificationStatus[];

const TOLL_FREE_USE_CASES = [
  '2FA', 'App Notifications', 'Appointments', 'Auctions', 'Auto Repair Services', 'Bank Transfers', 'Billing',
  'Booking Confirmations', 'Business Updates', 'COVID-19 Alerts', 'Career Training', 'Chatbot',
  'Conversational / Alerts', 'Courier Services & Deliveries', 'Emergency Alerts', 'Events & Planning',
  'Financial Services', 'Fraud Alerts', 'Fundraising', 'General Marketing', 'General School Updates', 'HR / Staffing',
  'Healthcare Alerts', 'Housing Community Updates', 'Insurance Services', 'Job Dispatch', 'Legal Services', 'Mixed',
  'Motivational Reminders', 'Notary Notifications', 'Order Notifications', 'Political', 'Public Works',
  'Real Estate Services', 'Religious Services', 'Repair and Diagnostics Alerts', 'Rewards Program', 'Surveys',
  'System Alerts', 'Voting Reminders', 'Waitlist Alerts', 'Webinar Reminders', 'Workshop Alerts',
] satisfies TollFreeUseCase[];

const TOLL_FREE_VOLUMES = [
  '10', '100', '1,000', '10,000', '100,000', '250,000', '500,000', '750,000', '1,000,000', '5,000,000', '10,000,000+',
] satisfies TollFreeMessageVolume[];

const committeeFields = {
  name: text("The committee's name, exactly as on its filing"),
  general_campaign_email: text("The committee's general contact email"),
  committee_type: choice(
    COMMITTEE_TYPES,
    'Federal (FEC) codes are the single letters: H House, S Senate, P Presidential, N or Q PAC, X or Y party. ' +
      'State, local and tribal: CA candidate, PA PAC, PT party, BA ballot measure, OT other.',
  ),
  campaign_locale: choice(['federal', 'state'], 'federal when registered with the FEC; state for a state, local or tribal committee'),
};

const filingFields = {
  locality: choice(['state', 'local', 'tribal'], 'Required for a state committee; a federal one has none'),
  city_county: text('Required when locality is local'),
  tribal_location: text('Required when locality is tribal'),
  fec_committee_id: text('Needed before submit for a federal committee'),
  committee_ein: text('Needed before submit'),
  campaign_website: text('With its scheme. Needed before submit for a state committee.'),
  filing_email: text('The email on the filing; an email PIN goes here. Needed before submit.'),
  filing_phone_number: text('The phone on the filing; a text PIN goes here. Needed before submit.'),
  filing_url: text('Where the filing can be read online, on fec.gov for a federal committee. Needed before submit.'),
  filing_url_instructions: text('How to find the committee on that page'),
  filing_address_line1: text('As on the filing. Needed before submit.'),
  filing_address_line2: text('Second address line'),
  filing_city: text('Needed before submit'),
  filing_state: text('Two-letter code. Needed before submit.'),
  filing_zip: text('Needed before submit'),
  filing_country: choice(['US'], 'Only US committees can be verified'),
  verification_method: choice(['email', 'text'], 'How the PIN is sent to the filing contact. Needed before submit.'),
  election_date: text('YYYY-MM-DD. Needed before submit for federal H, P, S, U and state CA, PT.'),
} satisfies Fields<UpdateCampaignVerifyRequestRequest, keyof typeof committeeFields>;

const tollFreeFields = {
  name: text('Your name for this verification'),
  phone_number_ids: texts('IDs of the toll-free numbers to verify (read_phone_numbers). Fixed after the first submit.'),
  org_type: choice(['political', '501c3', '501c4'], 'Needed before submit. Sets use_case unless you send one.'),
  use_case: choice(TOLL_FREE_USE_CASES, 'Political needs a campaign_verify_token'),
  message_volume: choice(TOLL_FREE_VOLUMES, 'Estimated messages a month. Needed before submit.'),
  business_name: text('Legal name. Needed before submit.'),
  corporate_website: text('With its scheme. Needed before submit.'),
  business_addr1: text('Needed before submit'),
  business_city: text('Needed before submit'),
  business_state: text('Needed before submit'),
  business_zip: text('Needed before submit'),
  business_contact_first_name: text('Needed before submit'),
  business_contact_last_name: text('Needed before submit'),
  business_contact_email: text("Use one at the website's domain: carriers often refuse others. Needed before submit."),
  business_contact_phone: text('E.164. Needed before submit.'),
  business_registration_number: text('Such as the EIN. Needed before submit.'),
  business_registration_type: text('What that number is, such as EIN. Needed before submit.'),
  business_registration_country: text('Two-letter ISO code. Needed before submit.'),
  use_case_summary: text('What you send and to whom. Needed before submit.'),
  production_message_content: text('A sample message. Needed before submit.'),
  opt_in_workflow: text('How people agree to receive the messages. Needed before submit.'),
  opt_in_workflow_image_urls: texts('Pages or images that show the opt-in'),
  age_gated_content: flag('Whether the messages carry age-restricted content'),
};

const tollFreeOptionalFields = {
  doing_business_as: text('Trade name'),
  business_addr2: text('Second address line'),
  entity_type: choice(['SOLE_PROPRIETOR', 'PRIVATE_PROFIT', 'PUBLIC_PROFIT', 'NON_PROFIT', 'GOVERNMENT'], 'Legal form'),
  additional_information: text('For the reviewer. Needed before submit with six or more numbers: say why.'),
  opt_in_keywords: text('Keywords people text to opt in'),
  help_message_response: text('The reply to HELP'),
  opt_in_confirmation_response: text('The reply that confirms an opt-in'),
  privacy_policy_url: text('URL'),
  terms_and_condition_url: text('URL'),
  isv_reseller: text('The reseller or software vendor filing for the organization, if any'),
  campaign_verify_token: text('Needed before submit when use_case is Political. A secret: never repeat it back.'),
  notes: text('Internal note, never sent to the carrier'),
} satisfies Fields<UpdateTollFreeVerificationRequest, keyof typeof tollFreeFields>;

/** A draft and a token import share one endpoint, and the API refuses a mix of the two. */
function verifyRequest(args: Args): CreateCampaignVerifyRequestRequest {
  const given = Object.keys(args).filter((key) => args[key] !== undefined);
  if (args.token !== undefined) {
    if (given.length !== 2 || args.brand_id === undefined) {
      throw new Error('Importing a verification takes token and brand_id, and nothing else.');
    }
    return bodyOf<ImportCampaignVerifyRequest>(args);
  }
  const missing = Object.keys(committeeFields).filter((key) => !given.includes(key));
  if (missing.length > 0 || args.brand_id !== undefined) {
    throw new Error(
      `A draft needs ${Object.keys(committeeFields).join(', ')} and no brand_id; an import takes token and brand_id.` +
        (missing.length > 0 ? ` Missing: ${missing.join(', ')}.` : ''),
    );
  }
  return bodyOf<CreateCampaignVerifyDraftRequest>(args);
}

async function verifyFee(client: PoliticalCommsClient, args: Args): Promise<string | undefined> {
  const { data } = await client.getCampaignVerifyRequest(s(args, 'id'));
  return feeQuote(await unitPrice(client, data.organization_id, (price) => price.key === 'campaign_verify'));
}

export const VERIFICATION_RESOURCES: Resource[] = [
  {
    name: 'read_campaign_verify_requests',
    title: 'Read Campaign Verify Requests',
    about:
      'Campaign Verify requests: the check that a political committee is who it says it is, which carriers require ' +
      'before a political brand may text.',
    modes: {
      list: {
        summary: "One organization's requests, newest first, one page at a time.",
        input: {
          organization_id: orgDefault,
          status: choice(VERIFY_STATUSES, 'EXPIRED matches a request past its expires_at'),
          ...pageParams,
        } satisfies Fields<ListCampaignVerifyRequestsQuery>,
        run: (client, args) => client.listCampaignVerifyRequests(bodyOf(args)),
      },
      detail: {
        summary: 'One request with its status and filing details. Once VERIFIED, tokens lists each token by token_last4.',
        details:
          'status: DRAFT; REQUESTED and IN_REVIEW (about one business day); APPROVED and PIN_SENT (waiting for the ' +
          'PIN sent to the filing contact); VERIFIED; REJECTED; WITHDRAWN; EXPIRED. renewable true means a new ' +
          'election cycle has begun. token itself is null here: only write_campaign_verify_requests verify_pin answers it.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getCampaignVerifyRequest(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_campaign_verify_requests',
    title: 'Write Campaign Verify Requests',
    about:
      'Verify a political committee: create a draft, submit it, then verify_pin with the PIN sent to the filing contact.',
    write: { destructive: false },
    modes: {
      create: {
        summary:
          'Save a draft (needs name, general_campaign_email, committee_type, campaign_locale), or import a ' +
          'verification issued elsewhere (token and brand_id only). Free.',
        details:
          'Details must match the committee filing exactly: ask the user, never guess. An import puts the ' +
          'verification on the brand.',
        input: {
          organization_id: orgDefault,
          ...committeeFields,
          ...filingFields,
          token: text('Import only: the token Campaign Verify issued. A secret: never repeat it back.'),
          brand_id: text('Import only: the brand to put the verification on'),
        } satisfies Fields<CreateCampaignVerifyRequestRequest>,
        run: (client, args) => client.createCampaignVerifyRequest(verifyRequest(args)),
      },
      update: {
        summary: 'Change a draft. Free.',
        input: { id: idParam, ...committeeFields, ...nullable(filingFields) },
        required: ['id'],
        run: (client, args) => client.updateCampaignVerifyRequest(s(args, 'id'), bodyOf(args)),
      },
      submit: {
        summary: 'Send a draft to Campaign Verify for review.',
        charges: 'Charges the Campaign Verify fee, at most once per draft.',
        estimate: verifyFee,
        details:
          'Review takes about one business day; a PIN then goes to the filing contact, so confirm that the user can ' +
          'reach that contact. A 422 names what is missing or refused, and says when a fee ' +
          'already paid is held. After a 502 CAMPAIGN_VERIFY_UNCONFIRMED the ' +
          'fee is held: submit again a few minutes later and it is not charged twice.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.submitCampaignVerifyRequest(s(args, 'id')),
      },
      verify_pin: {
        summary: 'Finish an approved request with the PIN its filing contact received. Free.',
        details:
          'Ask the user for the PIN; never guess one. On success status is VERIFIED: use the request id as ' +
          'campaign_verify_request_id in write_brands create, or its token in write_brands vet. The token is a secret: ' +
          'never repeat it back. Calling this again on a verified request answers it again. After a 502 read the ' +
          'request before trying again.',
        input: { id: idParam, pin: text('The PIN from the email or text') },
        required: ['id', 'pin'],
        run: (client, args) => client.verifyCampaignVerifyRequestPin(s(args, 'id'), { pin: s(args, 'pin') }),
      },
      resend_pin: {
        summary: 'Send the PIN again. Sends a real message to the filing contact. Free.',
        details: 'At most 3 in 10 minutes.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.resendCampaignVerifyRequestPin(s(args, 'id')),
      },
      renew: {
        summary: 'Open a draft for the next election cycle from a verified request whose renewable is true. Free.',
        details: 'submit then sends it and charges the fee. Asking again returns the same draft.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.renewCampaignVerifyRequest(s(args, 'id')),
      },
    },
  },
  {
    name: 'read_toll_free_verifications',
    title: 'Read Toll-Free Verifications',
    about: 'Toll-free verifications: the carrier approval a toll-free number needs before it can text.',
    modes: {
      list: {
        summary: 'Verifications with their status, one page at a time.',
        input: {
          organization_id: orgFilter,
          status: choice(TOLL_FREE_STATUSES, 'Filter by status'),
          ...pageParams,
        } satisfies Fields<ListTollFreeVerificationsQuery>,
        run: (client, args) => client.listTollFreeVerificationsPage(bodyOf(args)),
      },
      detail: {
        summary: 'One verification with every field sent to the carrier, and status_reason when Rejected.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.getTollFreeVerification(s(args, 'id')),
      },
    },
  },
  {
    name: 'write_toll_free_verifications',
    title: 'Write Toll-Free Verifications',
    about: 'Verify toll-free numbers with the carrier: create a draft, complete it, then submit it. Free.',
    write: { destructive: false },
    modes: {
      create: {
        summary: 'Save a draft. Nothing reaches the carrier until submit.',
        details: 'Nothing is filled in from the organization profile: ask the user for the legal details, never guess them.',
        input: {
          organization_id: orgDefault,
          ...tollFreeFields,
          ...tollFreeOptionalFields,
        } satisfies Fields<CreateTollFreeVerificationRequest>,
        required: ['name'],
        run: (client, args) => client.createTollFreeVerification(bodyOf(args)),
      },
      update: {
        summary: 'Change a draft, or a Rejected verification before submitting it again.',
        details: 'In any other status only notes can change (409 INVALID_STATE_TRANSITION).',
        input: { id: idParam, ...tollFreeFields, ...nullable(tollFreeOptionalFields) },
        required: ['id'],
        run: (client, args) => client.updateTollFreeVerification(s(args, 'id'), bodyOf(args)),
      },
      submit: {
        summary: 'Send the verification to the carrier for review.',
        details:
          'A 422 TOLLFREE_INCOMPLETE names a missing field and a 422 TOLLFREE_REJECTED the fields to check. After a ' +
          '502 wait five minutes and submit again.',
        input: { id: idParam },
        required: ['id'],
        run: (client, args) => client.submitTollFreeVerification(s(args, 'id')),
      },
    },
  },
];
