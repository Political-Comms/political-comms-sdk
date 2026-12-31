import { PoliticalCommsError } from './error';
import type {
  ApproveDraftRequest,
  CreateGenerationRequest,
  Draft,
  GenerationResult,
  GetProjectReportQuery,
  ListDraftsQuery,
  ProjectReport,
  SubmitDraftRequest,
  AddEmailCampaignRecipientRequest,
  AddProjectRecipientRequest,
  AddRecipientResponse,
  AllProjectStats,
  ApiResponse,
  Brand,
  Campaign,
  CampaignThroughput,
  ContactList,
  ContactListAnalysisResult,
  ContactListDetail,
  ContactListDownloadType,
  ContactListImportResult,
  Conversation,
  ConversationMessage,
  CopyProjectResult,
  CreateProjectRequest,
  CreateProjectResult,
  DeleteContactListResult,
  DeleteMediaResult,
  GetAllProjectStatsQuery,
  GetHierarchyQuery,
  GetLedgerUsageByInitiatorQuery,
  GetLedgerUsageQuery,
  GetMessageStatsQuery,
  HierarchyNode,
  ImportContactListRequest,
  CreateCalendarInviteRequest,
  CreateContactCardRequest,
  ImportMediaRequest,
  LedgerUsage,
  LedgerUsageByInitiator,
  ListBrandsQuery,
  ListCampaignsQuery,
  ListContactListsQuery,
  ListConversationMessagesQuery,
  ListConversationsQuery,
  ListMediaQuery,
  ListPhoneNumbersQuery,
  ListProjectsQuery,
  ListTollFreeVerificationsQuery,
  ListTrackingDomainsQuery,
  MediaFile,
  MediaFileDetail,
  MediaUsage,
  MediaImportResult,
  MessageStats,
  Organization,
  PhoneNumber,
  Project,
  ProjectDetail,
  ProjectStats,
  ProjectSurveyResults,
  ProjectThroughput,
  GetProjectSendCheckQuery,
  ListProjectRecipientsQuery,
  ProjectRecipient,
  SendCheck,
  RateLimitState,
  ReplyToConversationRequest,
  ReplyToConversationResult,
  RequestOptions,
  ScheduleProjectRequest,
  ScheduleProjectResult,
  TestProjectRequest,
  TestProjectResult,
  TollFreeVerification,
  TollFreeVerificationDetail,
  TrackingDomain,
  UnscheduleProjectResult,
  PauseProjectRequest,
  PauseProjectResult,
  StartProjectRequest,
  StartProjectResult,
  EndProjectResult,
  TriggerHookResponse,
  UpdateProjectRequest,
  UpdateProjectResult,
  AddTagContactsRequest,
  AddTagContactsResult,
  CreateTagRequest,
  DeleteTagResult,
  ListTagsQuery,
  RemoveTagContactsResult,
  RenameTagRequest,
  Tag,
  TagContactsByNameRequest,
  TagContactsByNameResult,
  TagContactsRequest,
  UntagContactsByNameRequest,
  UntagContactsByNameResult,
  // Email
  AddEmailSuppressionsRequest,
  AddEmailSuppressionsResult,
  CreateEmailCampaignRequest,
  CreateEmailTemplateRequest,
  CursorPage,
  DeletedResult,
  EmailCampaign,
  EmailCampaignStats,
  EmailDomain,
  EmailPageQuery,
  EmailSenderIdentity,
  EmailSuppression,
  EmailTemplate,
  EmailTemplateWithLint,
  ListEmailCampaignsQuery,
  ListEmailDomainsQuery,
  ListWebhookEndpointsQuery,
  WebhookEndpoint,
  WebhookEndpointWithDeliveries,
  GetWebhookEndpointQuery,
  CheckReplyRequest,
  CheckReplyResult,
  ListEmailSuppressionsQuery,
  ListEmailTemplatesQuery,
  RemoveEmailSuppressionsRequest,
  RemoveEmailSuppressionsResult,
  ResumeEmailCampaignInput,
  ScheduleEmailCampaignRequest,
  TestEmailCampaignResult,
  BrandDetail,
  CampaignVerifyRequest,
  ChargedResponse,
  ContactListMember,
  CreateBrandRequest,
  CreateCampaignRequest,
  CreateCampaignVerifyRequestRequest,
  CreateEmailDomainRequest,
  CreateEmailSenderRequest,
  CreateExportRequest,
  CreateOrganizationRequest,
  CreateSegmentRequest,
  CreateTextTemplateRequest,
  CreateTollFreeVerificationRequest,
  CreateUploadRequest,
  CreateWebhookEndpointRequest,
  CursorQuery,
  DeactivateCampaignResult,
  EmailCampaignRecipient,
  EmailCampaignReport,
  EmailCampaignTestSendResult,
  EmailTestSendResult,
  EstimateProjectRequest,
  Export,
  GetEmailCampaignReportQuery,
  ImportUploadedContactListRequest,
  ListCampaignVerifyRequestsQuery,
  ListContactListMembersQuery,
  ListEmailCampaignRecipientsQuery,
  ListEmailSendersQuery,
  ListExportsQuery,
  ListPeopleQuery,
  ListPricesQuery,
  ListSegmentsQuery,
  ListTextTemplatesQuery,
  OrganizationDetail,
  Person,
  PreviewSegmentRequest,
  Price,
  ProjectEstimate,
  RejectProjectRequest,
  Segment,
  SegmentPreview,
  SubmitCampaignRequest,
  TestEmailCampaignRequest,
  TestEmailTemplateRequest,
  TestWebhookEndpointResult,
  TextTemplate,
  TimelineEntry,
  UpdateBrandRequest,
  UpdateCampaignRequest,
  UpdateCampaignVerifyRequestRequest,
  UpdateConversationRequest,
  UpdateEmailCampaignRequest,
  UpdateEmailSenderRequest,
  UpdateEmailTemplateRequest,
  UpdateOrganizationRequest,
  UpdateSegmentRequest,
  UpdateTextTemplateRequest,
  UpdateTollFreeVerificationRequest,
  UpdateWebhookEndpointRequest,
  Upload,
  VerifyCampaignVerifyPinRequest,
  VetBrandRequest,
  WebhookEndpointSecret,
  WebhookEndpointWithSecret,
  AddFundsRequest,
  AvailablePhoneNumber,
  Balance,
  CreateDomainRequest,
  CreateDomainResult,
  CreateOptOutGroupRequest,
  CreateOptOutRequest,
  CreatePhoneNumberRequest,
  AddDomainRequest,
  BuyDomainRequest,
  DeleteDomainQuery,
  DeleteDomainResult,
  Domain,
  DomainRegistration,
  FundsPayment,
  GetBalanceQuery,
  IdempotentRequestOptions,
  Invoice,
  LedgerEntry,
  ListAvailablePhoneNumbersQuery,
  ListDomainsQuery,
  ListInvoicesQuery,
  ListLedgerEntriesQuery,
  ListOptOutGroupsQuery,
  ListOptOutsQuery,
  OptOut,
  OptOutGroup,
  PhoneNumberDetail,
  ReleasedPhoneNumber,
  UpdateBalanceRequest,
  UpdateOptOutGroupRequest,
  UpdatePhoneNumberRequest,
  Signup,
  StartedSignup,
  StartSignupRequest,
  CardLink,
} from './types';

const DEFAULT_BASE_URL = 'https://api.politicalcomms.com/v1';
/** Default retries after the first attempt, so 5 attempts total. */
const DEFAULT_MAX_RETRIES = 4;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_CAP_MS = 60_000;
const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);

export interface PoliticalCommsClientOptions {
  /**
   * API key (pc_live_*). Defaults to the POLITICAL_COMMS_API_KEY environment variable.
   * `null` makes a client with no key, for `startSignup` and `getSignup`.
   */
  apiKey?: string | null;
  /** API base URL. Defaults to https://api.politicalcomms.com/v1. */
  baseUrl?: string;
  /**
   * Maximum retries after the first attempt for 429 and 5xx responses.
   * Defaults to 4, so a request is attempted at most 5 times.
   */
  maxRetries?: number;
  /** Custom fetch implementation. Defaults to the global fetch. */
  fetch?: typeof fetch;
}


type QueryValue = string | number | undefined;

/** POSTs the API takes no Idempotency-Key on. */
const UNKEYED_POSTS = new Set(['/balance/card-link']);

/** A sign-up call: no API key exists yet. `secret` reads a sign-up that was started. */
interface Anonymous {
  secret?: string;
}

function credentials(apiKey: string | null, anonymous: Anonymous | undefined): Record<string, string> {
  if (anonymous) {
    return anonymous.secret === undefined ? {} : { Authorization: `Bearer ${anonymous.secret}` };
  }
  if (apiKey === null) {
    throw new Error('This client has no API key, so it can only start and read sign-ups.');
  }
  return { 'X-API-Key': apiKey };
}

/**
 * Other writes get a generated key when none is passed. Where a card or the
 * balance pays for something that cannot be undone, a generated key would be a
 * new one on the caller's own retry, and a second charge with it.
 */
function requireOwnKey(options: RequestOptions | undefined, what: string): void {
  if (!options?.idempotencyKey) {
    throw new Error(
      `${what} needs an idempotencyKey of your own. Keep it, and send the same key again if the call times out.`,
    );
  }
}

export class PoliticalCommsClient {
  readonly baseUrl: string;

  /**
   * Rate limit state from the most recent response, parsed from the
   * X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset headers.
   * Null until the first response is received.
   */
  lastRateLimit: RateLimitState | null = null;

  private readonly apiKey: string | null;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: PoliticalCommsClientOptions = {}) {
    const apiKey =
      options.apiKey === null
        ? null
        : (options.apiKey ??
          (typeof process !== 'undefined' ? process.env?.POLITICAL_COMMS_API_KEY : undefined));
    if (apiKey !== null && !apiKey) {
      throw new Error(
        'Missing Political Comms API key. Pass { apiKey } to PoliticalCommsClient or set the ' +
          'POLITICAL_COMMS_API_KEY environment variable. Keys are created in the dashboard ' +
          'under Admin > Settings > API and webhooks.',
      );
    }
    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  // -------------------------------------------------------------------------
  // Sign-ups (no API key)
  // -------------------------------------------------------------------------

  /**
   * POST /signups. Opens an account: the person at `email` gets a link, sets a
   * password and accepts the agreements. Nothing works until they do. Store the
   * `secret` in the answer and SHOW the person `user_code`: the page asks for it
   * and it is not in the email. Both are shown once. No API key is sent and the
   * call is never retried automatically. If the answer or the email is lost, call
   * again before they confirm, from the same IP address or with `options.secret`
   * (the current secret): new `secret`, code and link, and the old ones stop
   * working. Without either it is a 429 the same day, then `REGISTRATION_FAILED`. 503 `AGENT_SIGNUP_DISABLED` when sign-ups through the
   * API are turned off.
   */
  startSignup(
    body: StartSignupRequest,
    options?: RequestOptions & { secret?: string },
  ): Promise<ApiResponse<StartedSignup>> {
    return this.request('POST', '/signups', undefined, body, options, false, { secret: options?.secret });
  }

  /**
   * GET /signups/{id}, with the sign-up's `secret` in place of an API key. The
   * first `ready` answer holds the new key in `api_key`, one time only: store it
   * before anything else. Collect it within 7 days of the person confirming,
   * while they are still an owner. Poll once a minute or slower.
   */
  getSignup(id: string, secret: string, options?: RequestOptions): Promise<ApiResponse<Signup>> {
    return this.request('GET', `/signups/${encodeURIComponent(id)}`, undefined, undefined, options, true, { secret });
  }

  // -------------------------------------------------------------------------
  // Organizations and hierarchy
  // -------------------------------------------------------------------------

  /** GET /organizations */
  listOrganizations(options?: RequestOptions): Promise<ApiResponse<Organization[]>> {
    return this.request('GET', '/organizations', undefined, undefined, options);
  }

  /** GET /organizations, one page at a time. See `paginate`. */
  listOrganizationsPage(
    query: CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Organization>>> {
    return this.requestPage('/organizations', query, options);
  }

  /**
   * POST /organizations. Creates a sub-organization under your own, or under one
   * below it named by `organization_id`. Free, 10 an hour per key. Two organizations may share a
   * name, so pass an `idempotencyKey` when you retry across processes.
   */
  createOrganization(
    body: CreateOrganizationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<OrganizationDetail>> {
    return this.request('POST', '/organizations', undefined, body, options);
  }

  /** GET /organizations/{id} */
  getOrganization(id: string, options?: RequestOptions): Promise<ApiResponse<OrganizationDetail>> {
    return this.request('GET', `/organizations/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /organizations/{id}. Contact details and branding. To set a logo, add
   * the image with `importMedia`, wait until it is `ready`, then send its id as
   * `branding.logo_media_id`.
   */
  updateOrganization(
    id: string,
    body: UpdateOrganizationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<OrganizationDetail>> {
    return this.request('PATCH', `/organizations/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /** GET /hierarchy */
  getHierarchy(
    query: GetHierarchyQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<HierarchyNode>> {
    return this.request('GET', '/hierarchy', { organizationId: query.organizationId }, undefined, options);
  }

  // -------------------------------------------------------------------------
  // Brands, campaigns, tracking domains, phone numbers
  // -------------------------------------------------------------------------

  /** GET /brands */
  listBrands(query: ListBrandsQuery = {}, options?: RequestOptions): Promise<ApiResponse<Brand[]>> {
    return this.request('GET', '/brands', { organization_id: query.organization_id }, undefined, options);
  }

  /** GET /brands, one page at a time. See `paginate`. */
  listBrandsPage(
    query: ListBrandsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Brand>>> {
    return this.requestPage('/brands', query, options);
  }

  /** POST /brands. Saves a draft. Nothing is sent to the registry or charged until `submitBrand`. */
  createBrand(body: CreateBrandRequest, options?: RequestOptions): Promise<ApiResponse<BrandDetail>> {
    return this.request('POST', '/brands', undefined, body, options);
  }

  /** GET /brands/{id} */
  getBrand(id: string, options?: RequestOptions): Promise<ApiResponse<BrandDetail>> {
    return this.request('GET', `/brands/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /brands/{id}. An edit to a brand the registry already holds is sent
   * there by this call, free; read `status` afterwards. A field a registered
   * brand no longer takes is a 409 `BRAND_NOT_EDITABLE`
   * (`error.body.details.fields`) and nothing is saved.
   */
  updateBrand(
    id: string,
    body: UpdateBrandRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<BrandDetail>> {
    return this.request('PATCH', `/brands/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /brands/{id}. A 409 `BRAND_IN_USE` while it has campaigns, phone
   * numbers or unfinished projects. The registration fee is not refunded. Needs
   * an API key with the `public:delete` permission (and `public:write`).
   */
  deleteBrand(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/brands/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /brands/{id}/submit. CHARGES the brand registration fee and sends the
   * brand to the registry. `charge` says what the call cost. A refusal resolves
   * with `status` `REGISTRATION_FAILED` and the fee refunded: correct the brand
   * and submit again. Throws a 422 `BRAND_INCOMPLETE`
   * (`error.body.details.missing`), a 402 `INSUFFICIENT_BALANCE`, or a 502
   * `BRAND_REGISTRATION_UNCONFIRMED` when the registry gave no answer: the fee
   * is held, so submit again later. The client does not retry a 5xx on this
   * call.
   */
  submitBrand(id: string, options?: RequestOptions): Promise<ChargedResponse<BrandDetail>> {
    return this.request<BrandDetail>(
      'POST',
      `/brands/${encodeURIComponent(id)}/submit`,
      undefined,
      undefined,
      options,
      false,
    ) as Promise<ChargedResponse<BrandDetail>>;
  }

  /**
   * POST /brands/{id}/vet. `type` `external` CHARGES the vetting fee; `existing`
   * applies a Campaign Verify token free (`charge` null). A brand that cannot be
   * vetted this way is a 409 `VETTING_NOT_ELIGIBLE`. The client does not retry a
   * 5xx on this call.
   */
  vetBrand(
    id: string,
    body: VetBrandRequest,
    options?: RequestOptions,
  ): Promise<ChargedResponse<BrandDetail>> {
    return this.request<BrandDetail>(
      'POST',
      `/brands/${encodeURIComponent(id)}/vet`,
      undefined,
      body,
      options,
      false,
    ) as Promise<ChargedResponse<BrandDetail>>;
  }

  /** GET /campaigns */
  listCampaigns(
    query: ListCampaignsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<Campaign[]>> {
    return this.request(
      'GET',
      '/campaigns',
      {
        organization_id: query.organization_id,
        brand_id: query.brand_id,
        ended: query.ended !== undefined ? String(query.ended) : undefined,
      },
      undefined,
      options,
    );
  }

  /** GET /campaigns, one page at a time. See `paginate`. */
  listCampaignsPage(
    query: ListCampaignsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Campaign>>> {
    return this.requestPage('/campaigns', query, options);
  }

  /**
   * POST /campaigns. Saves a draft. Nothing is sent to the registry or charged
   * until `submitCampaign`.
   */
  createCampaign(body: CreateCampaignRequest, options?: RequestOptions): Promise<ApiResponse<Campaign>> {
    return this.request('POST', '/campaigns', undefined, body, options);
  }

  /** GET /campaigns/{id}. The campaign can send only once `sendable` is true. */
  getCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<Campaign>> {
    return this.request('GET', `/campaigns/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /campaigns/{id}. A field the campaign no longer takes is a 409
   * `CAMPAIGN_NOT_EDITABLE` (`error.body.details.fields`).
   */
  updateCampaign(
    id: string,
    body: UpdateCampaignRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<Campaign>> {
    return this.request('PATCH', `/campaigns/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /campaigns/{id}. Only a campaign the registry never took; end a
   * registered one with `deactivateCampaign`. Needs an API key with the
   * `public:delete` permission (and `public:write`).
   */
  deleteCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/campaigns/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /campaigns/{id}/submit. CHARGES the activation fee (three months of the
   * campaign fee, or one for `POLITICAL`) and sends the campaign to the
   * registry. A refusal resolves with `status` `failed`, its `status_reason`,
   * and `charge` null: correct the campaign and submit again with a new
   * idempotency key. `appeal_reason` asks for another review of a refused
   * registered campaign, free. A 502 `CAMPAIGN_REGISTRY_UNAVAILABLE` charged
   * nothing: read the campaign again before submitting again. The client does
   * not retry a 5xx on this call.
   */
  submitCampaign(
    id: string,
    body?: SubmitCampaignRequest,
    options?: RequestOptions,
  ): Promise<ChargedResponse<Campaign>> {
    return this.request<Campaign>(
      'POST',
      `/campaigns/${encodeURIComponent(id)}/submit`,
      undefined,
      body,
      options,
      false,
    ) as Promise<ChargedResponse<Campaign>>;
  }

  /**
   * POST /campaigns/{id}/deactivate. Final: releases the campaign's phone
   * numbers and stops its monthly fee. Nothing is refunded. A 409
   * `PHONE_IN_USE_BY_PROJECTS` while one of its numbers is sending.
   */
  deactivateCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<DeactivateCampaignResult>> {
    return this.request(
      'POST',
      `/campaigns/${encodeURIComponent(id)}/deactivate`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /campaigns/{id}/throughput. T-Mobile daily cap and today's use, AT&T per-minute rates. */
  getCampaignThroughput(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignThroughput>> {
    return this.request(
      'GET',
      `/campaigns/${encodeURIComponent(id)}/throughput`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /tracking-domains. Each row carries `health`, the daily carrier check of the link domain. */
  listTrackingDomains(
    query: ListTrackingDomainsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<TrackingDomain[]>> {
    return this.request(
      'GET',
      '/tracking-domains',
      { organization_id: query.organization_id },
      undefined,
      options,
    );
  }

  /** GET /tracking-domains, one page at a time. See `paginate`. */
  listTrackingDomainsPage(
    query: ListTrackingDomainsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<TrackingDomain>>> {
    return this.requestPage('/tracking-domains', query, options);
  }

  /** GET /phone-numbers */
  listPhoneNumbers(
    query: ListPhoneNumbersQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<PhoneNumber[]>> {
    return this.request(
      'GET',
      '/phone-numbers',
      {
        organization_id: query.organization_id,
        brand_id: query.brand_id,
        campaign_id: query.campaign_id,
        channel: query.channel,
        owner_type: query.owner_type,
      },
      undefined,
      options,
    );
  }

  /** GET /phone-numbers, one page at a time. See `paginate`. */
  listPhoneNumbersPage(
    query: ListPhoneNumbersQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<PhoneNumber>>> {
    return this.requestPage('/phone-numbers', query, options);
  }

  /**
   * GET /phone-numbers/available. Numbers you can buy right now; another buyer
   * can take one at any moment. Limited to 100 searches a minute per key.
   */
  listAvailablePhoneNumbers(
    query: ListAvailablePhoneNumbersQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<AvailablePhoneNumber[]>> {
    return this.request(
      'GET',
      '/phone-numbers/available',
      {
        type: query.type,
        area_code: query.area_code,
        state: query.state,
        city: query.city,
        contains: query.contains,
        limit: query.limit,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /phone-numbers. BUYS numbers and charges the rest of this month; the
   * monthly rate then renews by itself. The order is all or nothing. The same
   * request with the same `idempotencyKey` answers the first order, so pass one
   * when you retry across processes.
   */
  createPhoneNumber(
    body: CreatePhoneNumberRequest,
    options?: RequestOptions,
  ): Promise<ChargedResponse<PhoneNumberDetail[]>> {
    return this.request('POST', '/phone-numbers', undefined, body, options, false) as Promise<
      ChargedResponse<PhoneNumberDetail[]>
    >;
  }

  /** GET /phone-numbers/{id}. A released number is not found. */
  getPhoneNumber(id: string, options?: RequestOptions): Promise<ApiResponse<PhoneNumberDetail>> {
    return this.request('GET', `/phone-numbers/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /phone-numbers/{id}. Send only what changes. Putting a parked number
   * back into use charges the rest of this month; `charge` says what was taken.
   * `shares` replaces the whole list. The six STOP and START reply settings are
   * for short codes only.
   */
  updatePhoneNumber(
    id: string,
    body: UpdatePhoneNumberRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<PhoneNumberDetail> & Partial<ChargedResponse<PhoneNumberDetail>>> {
    return this.request('PATCH', `/phone-numbers/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /** DELETE /phone-numbers/{id}. Releases the number for good; nothing is refunded. */
  deletePhoneNumber(id: string, options?: RequestOptions): Promise<ApiResponse<ReleasedPhoneNumber>> {
    return this.request('DELETE', `/phone-numbers/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  // -------------------------------------------------------------------------
  // Domains
  // -------------------------------------------------------------------------

  /** GET /domains. Link and app domains, or with `purpose: 'registration'` the names bought here. */
  listDomains(
    query: ListDomainsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Domain | DomainRegistration>>> {
    return this.request(
      'GET',
      '/domains',
      {
        purpose: query.purpose,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /domains. Adds a domain you own (charges the setup fee) or buys one.
   * With `purchase: true` and no `expected_total` the answer is only the price:
   * pass no `idempotencyKey` on that call. To buy, send the same body with
   * `expected_total` and a key of its own. After a timeout, send the same body
   * with the same `idempotencyKey`, which never charges twice.
   */
  createDomain(
    body: AddDomainRequest | (BuyDomainRequest & { expected_total?: never }),
    options?: RequestOptions,
  ): Promise<ApiResponse<CreateDomainResult>>;
  createDomain(
    body: CreateDomainRequest,
    options: IdempotentRequestOptions,
  ): Promise<ApiResponse<CreateDomainResult>>;
  createDomain(
    body: CreateDomainRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CreateDomainResult>> {
    const buys = body.purchase === true && body.expected_total !== undefined;
    if (buys) requireOwnKey(options, 'A domain purchase');
    return this.request('POST', '/domains', undefined, body, options, !buys);
  }

  /** GET /domains/{id}. One domain or one purchase. */
  getDomain(id: string, options?: RequestOptions): Promise<ApiResponse<Domain | DomainRegistration>> {
    return this.request('GET', `/domains/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * DELETE /domains/{id}. A link domain that unsent work still uses throws a 409
   * `DOMAIN_IN_USE` until you pass `replacement_id`. The setup fee is not returned.
   */
  deleteDomain(
    id: string,
    query: DeleteDomainQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<DeleteDomainResult>> {
    return this.request(
      'DELETE',
      `/domains/${encodeURIComponent(id)}`,
      { replacement_id: query.replacement_id },
      undefined,
      options,
    );
  }

  /**
   * POST /domains/{id}/verify. Checks DNS now. On a failed domain it starts setup
   * again, charging the setup fee if it was returned. Use a new key for each check.
   */
  verifyDomain(id: string, options?: RequestOptions): Promise<ApiResponse<Domain>> {
    return this.request('POST', `/domains/${encodeURIComponent(id)}/verify`, undefined, undefined, options);
  }

  // -------------------------------------------------------------------------
  // Toll-free verifications
  // -------------------------------------------------------------------------

  /** GET /toll-free-verifications */
  listTollFreeVerifications(
    query: ListTollFreeVerificationsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<TollFreeVerification[]>> {
    return this.request(
      'GET',
      '/toll-free-verifications',
      { organization_id: query.organization_id, status: query.status },
      undefined,
      options,
    );
  }

  /** GET /toll-free-verifications/{id} */
  getTollFreeVerification(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<TollFreeVerificationDetail>> {
    return this.request(
      'GET',
      `/toll-free-verifications/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /toll-free-verifications, one page at a time. See `paginate`. */
  listTollFreeVerificationsPage(
    query: ListTollFreeVerificationsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<TollFreeVerification>>> {
    return this.requestPage('/toll-free-verifications', query, options);
  }

  /**
   * POST /toll-free-verifications. Saves a draft. Free, and nothing is sent to
   * the carrier until `submitTollFreeVerification`.
   */
  createTollFreeVerification(
    body: CreateTollFreeVerificationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TollFreeVerificationDetail>> {
    return this.request('POST', '/toll-free-verifications', undefined, body, options);
  }

  /**
   * PATCH /toll-free-verifications/{id}. A draft, or a refused verification
   * before you submit it again. Otherwise only `notes` can change (409
   * `INVALID_STATE_TRANSITION`).
   */
  updateTollFreeVerification(
    id: string,
    body: UpdateTollFreeVerificationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TollFreeVerificationDetail>> {
    return this.request(
      'PATCH',
      `/toll-free-verifications/${encodeURIComponent(id)}`,
      undefined,
      body,
      options,
    );
  }

  /**
   * DELETE /toll-free-verifications/{id}. Drafts only. Needs an API key with the
   * `public:delete` permission (and `public:write`).
   */
  deleteTollFreeVerification(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request(
      'DELETE',
      `/toll-free-verifications/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /toll-free-verifications/{id}/submit. Sends it to the carrier for
   * review. Free. A missing field is a 422 `TOLLFREE_INCOMPLETE`, a submission
   * the carrier will not take as written a 422 `TOLLFREE_REJECTED`. After a 502
   * `EXTERNAL_SERVICE_ERROR`, wait five minutes and submit again. The client
   * does not retry a 5xx on this call.
   */
  submitTollFreeVerification(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<TollFreeVerificationDetail>> {
    return this.request(
      'POST',
      `/toll-free-verifications/${encodeURIComponent(id)}/submit`,
      undefined,
      undefined,
      options,
      false,
    );
  }

  // -------------------------------------------------------------------------
  // Campaign Verify requests
  // -------------------------------------------------------------------------

  /** GET /campaign-verify-requests. One organization's requests, newest first. */
  listCampaignVerifyRequests(
    query: ListCampaignVerifyRequestsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<CampaignVerifyRequest>>> {
    return this.request(
      'GET',
      '/campaign-verify-requests',
      {
        status: query.status,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /campaign-verify-requests. Saves a draft, or, with `token` and
   * `brand_id` alone, imports a verification issued elsewhere. Free either way.
   */
  createCampaignVerifyRequest(
    body: CreateCampaignVerifyRequestRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request('POST', '/campaign-verify-requests', undefined, body, options);
  }

  /** GET /campaign-verify-requests/{id} */
  getCampaignVerifyRequest(id: string, options?: RequestOptions): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request(
      'GET',
      `/campaign-verify-requests/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /** PATCH /campaign-verify-requests/{id}. Drafts only. */
  updateCampaignVerifyRequest(
    id: string,
    body: UpdateCampaignVerifyRequestRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request(
      'PATCH',
      `/campaign-verify-requests/${encodeURIComponent(id)}`,
      undefined,
      body,
      options,
    );
  }

  /**
   * DELETE /campaign-verify-requests/{id}. A draft, or a rejected or withdrawn
   * request. Needs an API key with the `public:delete` permission (and
   * `public:write`).
   */
  deleteCampaignVerifyRequest(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request(
      'DELETE',
      `/campaign-verify-requests/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /campaign-verify-requests/{id}/submit. CHARGES the Campaign Verify fee,
   * at most once per draft, and sends the request. Review takes about one
   * business day; a PIN then goes to the filing contact: finish with
   * `verifyCampaignVerifyRequestPin`. After a 502 `CAMPAIGN_VERIFY_UNCONFIRMED`
   * the fee is held, and a submit a few minutes later is not charged again. When a
   * `CAMPAIGN_VERIFY_INCOMPLETE` follows a fee already paid, the message says so. The
   * client does not retry a 5xx on this call.
   */
  submitCampaignVerifyRequest(
    id: string,
    options?: RequestOptions,
  ): Promise<ChargedResponse<CampaignVerifyRequest>> {
    return this.request<CampaignVerifyRequest>(
      'POST',
      `/campaign-verify-requests/${encodeURIComponent(id)}/submit`,
      undefined,
      undefined,
      options,
      false,
    ) as Promise<ChargedResponse<CampaignVerifyRequest>>;
  }

  /**
   * POST /campaign-verify-requests/{id}/renew. Opens a free draft for the next
   * election cycle from a verified request whose `renewable` is true.
   */
  renewCampaignVerifyRequest(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request(
      'POST',
      `/campaign-verify-requests/${encodeURIComponent(id)}/renew`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /campaign-verify-requests/{id}/verify-pin. On success the request is
   * `VERIFIED` and `tokens` holds its token. Limited to 10 calls a minute per
   * key. After a 502, read the request before trying again; the client does not
   * retry a 5xx on this call.
   */
  verifyCampaignVerifyRequestPin(
    id: string,
    body: VerifyCampaignVerifyPinRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request(
      'POST',
      `/campaign-verify-requests/${encodeURIComponent(id)}/verify-pin`,
      undefined,
      body,
      options,
      false,
    );
  }

  /**
   * POST /campaign-verify-requests/{id}/resend-pin. Each call is a message to
   * the filing contact; limited to 3 in 10 minutes per key. The client does not
   * retry a 5xx on this call.
   */
  resendCampaignVerifyRequestPin(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<CampaignVerifyRequest>> {
    return this.request(
      'POST',
      `/campaign-verify-requests/${encodeURIComponent(id)}/resend-pin`,
      undefined,
      undefined,
      options,
      false,
    );
  }


  // -------------------------------------------------------------------------
  // Contact lists
  // -------------------------------------------------------------------------

  /** GET /contact-lists */
  listContactLists(
    query: ListContactListsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<ContactList[]>> {
    return this.request(
      'GET',
      '/contact-lists',
      { organization_id: query.organization_id, brand_id: query.brand_id, channel: query.channel },
      undefined,
      options,
    );
  }

  /** GET /contact-lists, one page at a time. See `paginate`. */
  listContactListsPage(
    query: ListContactListsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<ContactList>>> {
    return this.requestPage('/contact-lists', query, options);
  }

  /** GET /contact-lists/{id} */
  getContactList(id: string, options?: RequestOptions): Promise<ApiResponse<ContactListDetail>> {
    return this.request('GET', `/contact-lists/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /contact-lists/import
   *
   * The one list import: send `phone_column`, `email_column`, or both. The
   * server fetches `source_url` (or reads the file of an `upload_id` from
   * `createUpload`) and returns 202; branch on `purpose` in the
   * result, because a `do_not_contact` import returns no `list_id`. `consent`
   * is optional and allowed only for an `audience` list with emails. With
   * `merge_tags`, phones map only the named columns while emails also map
   * every remaining column. Poll `getContactList` for
   * the phone side (`import`) and the email side (`email.status`).
   */
  importContactList(
    body: ImportContactListRequest | ImportUploadedContactListRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ContactListImportResult>> {
    return this.request('POST', '/contact-lists/import', undefined, body, options);
  }

  /**
   * POST /contact-lists/{id}/analyze
   *
   * Billable per lookup, charged to the list's organization. Returns 202 with
   * `cost_cents` and `numbers_queued`, or 200 with `analysis.status`
   * `complete` (cost 0) when nothing is left to analyze; a run already in
   * progress returns 202 with cost 0. A `failed` list whose analysis stopped
   * can be analyzed again, charged only for numbers not yet checked; a list
   * still importing or segmenting, or awaiting support after a stopped
   * analysis, throws a 400 `LIST_NOT_READY`. An insufficient balance throws a 402
   * `INSUFFICIENT_BALANCE` with nothing queued. The client sends an
   * Idempotency-Key automatically, so a retry is not charged twice. Poll
   * `getContactList` until `analysis.status` is `complete`, or subscribe to
   * the `contact_list.analyzed` webhook.
   */
  analyzeContactList(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<ContactListAnalysisResult>> {
    return this.request(
      'POST',
      `/contact-lists/${encodeURIComponent(id)}/analyze`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * GET /contact-lists/{id}/download?type=original|analyzed
   *
   * Resolves to the CSV text. `original` has the phone number, original row,
   * and custom fields; `analyzed` adds phone type, carrier, mobile flag,
   * opt-out flag, city, and state. Requesting `analyzed` before
   * `analysis.status` is `complete` throws a 409 `ANALYSIS_NOT_COMPLETE`.
   * The `downloads` URLs on `getContactList` point at this same endpoint.
   */
  async downloadContactList(
    id: string,
    type: ContactListDownloadType,
    options?: RequestOptions,
  ): Promise<string> {
    const response = await this.send(
      'GET',
      `/contact-lists/${encodeURIComponent(id)}/download`,
      { type },
      undefined,
      options ?? {},
      'text/csv',
    );
    return response.text();
  }

  /**
   * DELETE /contact-lists/{id}. Removes the list's phone numbers and its emails.
   * Needs an API key with the `public:delete` permission (and `public:write`); other keys get a 403.
   */
  deleteContactList(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<DeleteContactListResult>> {
    return this.request(
      'DELETE',
      `/contact-lists/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * GET /contact-lists/{id}/members. The people on a list, with their mapped
   * fields and a live `opted_out`. This returns personal data. Throws a 410
   * `LIST_ARCHIVED` once the contacts were removed, 12 months after upload.
   */
  listContactListMembers(
    id: string,
    query: ListContactListMembersQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<ContactListMember>>> {
    return this.request(
      'GET',
      `/contact-lists/${encodeURIComponent(id)}/members`,
      { channel: query.channel, limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  // -------------------------------------------------------------------------
  // Uploads and people
  // -------------------------------------------------------------------------

  /**
   * POST /uploads. A one-time URL for a file you cannot host at a public
   * `source_url`. Send the bytes to `upload.url` with `upload.method` and every
   * header in `upload.headers`, without your API key, then pass the `id` as
   * `upload_id` to `importContactList`.
   */
  createUpload(body: CreateUploadRequest, options?: RequestOptions): Promise<ApiResponse<Upload>> {
    return this.request('POST', '/uploads', undefined, body, options);
  }

  /**
   * GET /people. Looks a person up by exactly one of `phone` and `email`; there
   * is no way to list everyone. This returns personal data.
   */
  listPeople(query: ListPeopleQuery, options?: RequestOptions): Promise<ApiResponse<CursorPage<Person>>> {
    return this.request(
      'GET',
      '/people',
      {
        phone: query.phone,
        email: query.email,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /**
   * GET /people/{id}/timeline. Texts and emails between one person and their
   * organization, newest first: 180 days of texts, 4 years of emails.
   */
  listPersonTimeline(
    id: string,
    query: CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<TimelineEntry>>> {
    return this.request(
      'GET',
      `/people/${encodeURIComponent(id)}/timeline`,
      { limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }


  // -------------------------------------------------------------------------
  // Tags
  // -------------------------------------------------------------------------

  /** GET /tags. Every tag of one organization, sorted by name; not paginated. */
  listTags(query: ListTagsQuery = {}, options?: RequestOptions): Promise<ApiResponse<Tag[]>> {
    return this.request('GET', '/tags', { organization_id: query.organization_id }, undefined, options);
  }

  /** GET /tags, one page at a time. See `paginate`. */
  listTagsPage(
    query: ListTagsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Tag>>> {
    return this.requestPage('/tags', query, options);
  }

  /**
   * POST /tags. A manual tag by `name`, or an activity tag by
   * `activity_event` and optional `within_days`. Creating an activity tag
   * that already exists returns it (200 instead of 201). A taken name is a
   * 409 `TAG_NAME_TAKEN`.
   */
  createTag(body: CreateTagRequest, options?: RequestOptions): Promise<ApiResponse<Tag>> {
    return this.request('POST', '/tags', undefined, body, options);
  }

  /** PATCH /tags/{id}. Manual tags only (400 `TAG_NOT_MANUAL`); 409 `TAG_NAME_TAKEN` on a clash. */
  renameTag(id: string, body: RenameTagRequest, options?: RequestOptions): Promise<ApiResponse<Tag>> {
    return this.request('PATCH', `/tags/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /tags/{id}. Needs an API key with the `public:delete` permission
   * (and `public:write`). A 409 `TAG_IN_USE` carries `TagInUseDetails` in
   * `error.body.details`: the live sends still using the tag.
   */
  deleteTag(id: string, options?: RequestOptions): Promise<ApiResponse<DeleteTagResult>> {
    return this.request('DELETE', `/tags/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /tags/contacts. Tags contacts with the manual tag of that name,
   * creating it when the organization has none (`created: true`). A name
   * matching an activity tag's generated name makes a manual tag beside it;
   * 409 `TAG_BUSY` as for `addTagContacts`. A `contact_list_id` source is queued as for
   * `addTagContacts`; the tag is still created by this call. `fire_triggers`
   * as for `addTagContacts`.
   */
  tagContacts(
    body: TagContactsByNameRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TagContactsByNameResult>> {
    return this.request('POST', '/tags/contacts', undefined, body, options);
  }

  /**
   * DELETE /tags/contacts, with the same body as `tagContacts`. Never creates
   * a tag: 404 `NOT_FOUND` when no tag has that name. Needs an API key with
   * the `public:delete` permission (and `public:write`).
   */
  untagContacts(
    body: UntagContactsByNameRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<UntagContactsByNameResult>> {
    return this.request('DELETE', '/tags/contacts', undefined, body, options);
  }

  /**
   * POST /tags/{id}/contacts. Manual tags only (400 `TAG_NOT_MANUAL`). A 409
   * `TAG_BUSY` means an import is writing the same contacts; retry in about a
   * minute. `identifiers` answer 200 with counts; a `contact_list_id` is
   * tagged in the background (202, `{ queued: true, job_id }`, no counts),
   * and the outcome shows as the tag's `member_count` on `listTags`.
   *
   * Tagging into a tag with `live_triggers` sends those triggered projects
   * and campaigns to the newly tagged contacts unless `fire_triggers` is
   * false (it defaults to true for `identifiers`, false for a list); the 200
   * then carries `triggers.entered`.
   */
  addTagContacts(
    id: string,
    body: AddTagContactsRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<AddTagContactsResult>> {
    return this.request('POST', `/tags/${encodeURIComponent(id)}/contacts`, undefined, body, options);
  }

  /**
   * DELETE /tags/{id}/contacts, with the same body and the same queued
   * answer for a `contact_list_id` as `addTagContacts`. Needs an API key with the `public:delete` permission (and `public:write`).
   */
  removeTagContacts(
    id: string,
    body: TagContactsRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<RemoveTagContactsResult>> {
    return this.request('DELETE', `/tags/${encodeURIComponent(id)}/contacts`, undefined, body, options);
  }

  // -------------------------------------------------------------------------
  // Opt-outs and opt-out groups
  // -------------------------------------------------------------------------

  /** GET /opt-outs. With `phone`, an empty page means none of your lists blocks that number. */
  listOptOuts(
    query: ListOptOutsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<OptOut>>> {
    return this.request(
      'GET',
      '/opt-outs',
      {
        phone: query.phone,
        brand_id: query.brand_id,
        toll_free_verification_id: query.toll_free_verification_id,
        phone_number_id: query.phone_number_id,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /** POST /opt-outs. Safe to repeat: the same number and sender returns the same opt-out. */
  createOptOut(body: CreateOptOutRequest, options?: RequestOptions): Promise<ApiResponse<OptOut>> {
    return this.request('POST', '/opt-outs', undefined, body, options);
  }

  /**
   * DELETE /opt-outs/{id}. Removes an opt-out added through the API or uploaded in a
   * file. One the person made by texting STOP throws a 409 `OPT_OUT_BY_REPLY`. One
   * someone on your team added by hand in the app throws a 409 `OPT_OUT_BY_PERSON`:
   * remove it in the app.
   */
  deleteOptOut(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/opt-outs/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** GET /opt-out-groups */
  listOptOutGroups(
    query: ListOptOutGroupsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<OptOutGroup>>> {
    return this.request(
      'GET',
      '/opt-out-groups',
      { organization_id: query.organization_id, limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  /** POST /opt-out-groups. Creates an empty group; add senders with `updateOptOutGroup`. */
  createOptOutGroup(
    body: CreateOptOutGroupRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<OptOutGroup>> {
    return this.request('POST', '/opt-out-groups', undefined, body, options);
  }

  /** PATCH /opt-out-groups/{id}. `members` replaces the whole set. */
  updateOptOutGroup(
    id: string,
    body: UpdateOptOutGroupRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<OptOutGroup>> {
    return this.request('PATCH', `/opt-out-groups/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /** DELETE /opt-out-groups/{id}. No opt-out is removed; each sender keeps its own. */
  deleteOptOutGroup(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/opt-out-groups/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  // -------------------------------------------------------------------------
  // Segments
  // -------------------------------------------------------------------------

  /** GET /segments. Newest first, across every organization the key can access. */
  listSegments(
    query: ListSegmentsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Segment>>> {
    return this.request(
      'GET',
      '/segments',
      {
        channel: query.channel,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /segments. Saves a segment and builds it. Free. Poll `getSegment` until
   * `status` is `ready`, then use its `id` in a project's `contact_list_ids` or
   * as an email campaign's `segment_id`.
   */
  createSegment(body: CreateSegmentRequest, options?: RequestOptions): Promise<ApiResponse<Segment>> {
    return this.request('POST', '/segments', undefined, body, options);
  }

  /**
   * POST /segments/preview. Counts who the rules match, without saving anything.
   * Free, limited to 60 requests a minute.
   */
  previewSegment(body: PreviewSegmentRequest, options?: RequestOptions): Promise<ApiResponse<SegmentPreview>> {
    return this.request('POST', '/segments/preview', undefined, body, options);
  }

  /** GET /segments/{id} */
  getSegment(id: string, options?: RequestOptions): Promise<ApiResponse<Segment>> {
    return this.request('GET', `/segments/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** PATCH /segments/{id}. New email rules rebuild the segment; a text segment can only be renamed. */
  updateSegment(
    id: string,
    body: UpdateSegmentRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<Segment>> {
    return this.request('PATCH', `/segments/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /segments/{id}. A 409 while a scheduled or sending project or email
   * campaign uses it. Needs an API key with the `public:delete` permission (and
   * `public:write`).
   */
  deleteSegment(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/segments/${encodeURIComponent(id)}`, undefined, undefined, options);
  }


  // -------------------------------------------------------------------------
  // Media
  // -------------------------------------------------------------------------

  /** GET /media */
  listMedia(query: ListMediaQuery = {}, options?: RequestOptions): Promise<ApiResponse<MediaFile[]>> {
    return this.request(
      'GET',
      '/media',
      { organization_id: query.organization_id, brand_id: query.brand_id },
      undefined,
      options,
    );
  }

  /** GET /media, one page at a time. See `paginate`. */
  listMediaPage(
    query: ListMediaQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<MediaFile>>> {
    return this.requestPage('/media', query, options);
  }

  /** POST /media */
  importMedia(
    body: ImportMediaRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<MediaImportResult>> {
    return this.request('POST', '/media', undefined, body, options);
  }

  /** POST /media/contact-cards. The result is ready at once; pass its `media_id` in `media_ids`. */
  createContactCard(
    body: CreateContactCardRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<MediaFileDetail>> {
    return this.request('POST', '/media/contact-cards', undefined, body, options);
  }

  /** POST /media/calendar-invites. The result is ready at once; pass its `media_id` in `media_ids`. */
  createCalendarInvite(
    body: CreateCalendarInviteRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<MediaFileDetail>> {
    return this.request('POST', '/media/calendar-invites', undefined, body, options);
  }

  /** GET /media/{id} */
  getMedia(id: string, options?: RequestOptions): Promise<ApiResponse<MediaFileDetail>> {
    return this.request('GET', `/media/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** DELETE /media/{id}. Needs an API key with the `public:delete` permission (and `public:write`); other keys get a 403. */
  deleteMedia(id: string, options?: RequestOptions): Promise<ApiResponse<DeleteMediaResult>> {
    return this.request('DELETE', `/media/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  // -------------------------------------------------------------------------
  // Projects
  // -------------------------------------------------------------------------

  /** GET /projects */
  listProjects(query: ListProjectsQuery = {}, options?: RequestOptions): Promise<ApiResponse<Project[]>> {
    return this.request(
      'GET',
      '/projects',
      {
        organization_id: query.organization_id,
        brand_id: query.brand_id,
        campaign_id: query.campaign_id,
        type: query.type,
      },
      undefined,
      options,
    );
  }

  /** GET /projects, one page at a time. See `paginate`. */
  listProjectsPage(
    query: ListProjectsQuery & CursorQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Project>>> {
    return this.requestPage('/projects', query, options);
  }

  /**
   * POST /projects. Returns `403 ONBOARDING_INCOMPLETE` if the organization's
   * 14-day setup grace window has passed and the business profile or funding
   * step is still incomplete; `error.body.details` carries `missingSteps`
   * (`'profile' | 'funding'`) and `onboardingUrl`. Returns
   * `409 SENDING_PAUSED` if sending is paused for the organization or
   * platform-wide; `error.body.details.scope` is `'organization' | 'platform'`.
   * Throws a 409 `LIST_ANALYSIS_IN_PROGRESS` while a contact list on the
   * project is being analyzed; wait for `analysis.status` `complete`. A 409
   * `LIST_ARCHIVED` names a list whose contacts were removed 12 months after
   * upload; choose another list or upload the file again. Message text with a
   * public link shortener or a numeric IP address link is a 400; `updateProject`
   * refuses it too.
   */
  createProject(
    body: CreateProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CreateProjectResult>> {
    return this.request('POST', '/projects', undefined, body, options);
  }

  /**
   * POST /projects/estimate. What a broadcast would reach and cost. Nothing is
   * saved, sent or charged. Limited to 60 requests a minute.
   */
  estimateProject(
    body: EstimateProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ProjectEstimate>> {
    return this.request('POST', '/projects/estimate', undefined, body, options);
  }

  /** GET /projects/stats */
  getAllProjectStats(
    query: GetAllProjectStatsQuery,
    options?: RequestOptions,
  ): Promise<ApiResponse<AllProjectStats>> {
    return this.request(
      'GET',
      '/projects/stats',
      {
        startDate: query.startDate,
        endDate: query.endDate,
        organizationId: query.organizationId,
        brandId: query.brandId,
        campaignId: query.campaignId,
        status: query.status,
        limit: query.limit !== undefined ? String(query.limit) : undefined,
        offset: query.offset !== undefined ? String(query.offset) : undefined,
      },
      undefined,
      options,
    );
  }

  /** GET /projects/{id} */
  getProject(id: string, options?: RequestOptions): Promise<ApiResponse<ProjectDetail>> {
    return this.request('GET', `/projects/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /projects/{id}. Throws a 409 `LIST_ANALYSIS_IN_PROGRESS` while a
   * contact list on the project is being analyzed; wait for `analysis.status`
   * `complete`. A 409 `LIST_ARCHIVED` names a list whose contacts were removed
   * 12 months after upload. Editable in `draft`, `awaiting_test`, `ready`, and `paused`;
   * any edit moves the project to `awaiting_test`. To resume a paused project
   * after an edit: `updateProject`, then `testProject`, then `scheduleProject`.
   * Changing the sending setup (`channel`, `brand_id`, `campaign_id`,
   * `toll_free_verification_id`) requires the full setup plus
   * `phone_number_ids`; see `UpdateProjectRequest`.
   */
  updateProject(
    id: string,
    body: UpdateProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<UpdateProjectResult>> {
    return this.request('PATCH', `/projects/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /projects/{id}. Any status; messages still waiting are not sent.
   * Cannot be undone. A 409 with `error.body.details.complete` false means
   * delete again to finish. Needs an API key with the `public:delete` permission
   * (and `public:write`).
   */
  deleteProject(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/projects/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** GET /projects/{id}/stats */
  getProjectStats(id: string, options?: RequestOptions): Promise<ApiResponse<ProjectStats>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/stats`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * GET /projects/{id}/survey-results. Topline survey results: per-question
   * option counts and percentages, the unmatched/open-ended "other" bucket,
   * and overall completion/dropoff rates. The numbers match the survey results
   * page in the dashboard. Rejects with a 409 `NOT_A_SURVEY` error when the
   * project is not a survey.
   */
  getProjectSurveyResults(id: string, options?: RequestOptions): Promise<ApiResponse<ProjectSurveyResults>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/survey-results`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /projects/{id}/report. Reply insights and A/B test figures beyond `getProjectStats`. */
  getProjectReport(
    id: string,
    query: GetProjectReportQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<ProjectReport>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/report`,
      { sections: query.sections },
      undefined,
      options,
    );
  }

  /** GET /projects/{id}/send-check. Advisory warnings (never block a send) and a send-time hint; `at` and `timezone` are optional. */
  getProjectSendCheck(
    id: string,
    query: GetProjectSendCheckQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<SendCheck>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/send-check`,
      { at: query.at, timezone: query.timezone },
      undefined,
      options,
    );
  }

  /** GET /projects/{id}/throughput. Estimated recipients per carrier and how long AT&T takes (`will_pause` is always false). */
  getProjectThroughput(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<ProjectThroughput>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/throughput`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /projects/{id}/test. A contact's `merge_values` overrides sampling from the
   * project's lists for that contact; its tags render from the supplied values instead.
   * Opted-out numbers are not sent or charged and are listed in `opted_out`. Throws a
   * 409 `CONTACT_OPTED_OUT` when every number in the request has opted out.
   * Messages that could not be queued, or that the balance does not cover, are listed
   * in `not_queued`; the call throws 402 or 503 only when no message was sent.
   */
  testProject(
    id: string,
    body: TestProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TestProjectResult>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/test`, undefined, body, options);
  }

  /**
   * POST /projects/{id}/schedule. Returns `409 SENDING_PAUSED` if sending is
   * paused for the organization or platform-wide; `error.body.details.scope`
   * is `'organization' | 'platform'`. Also resumes a `paused` project: for a
   * `brand_daily_cap` pause (T-Mobile rejected messages over the cap), pass a
   * morning `scheduled_at` inside the next day's sending hours (the project's window: 8 AM to 10 PM in the time zone of most recipients, or 8 AM Eastern to 10 PM Pacific when no zone holds a majority), or call without one
   * to try T-Mobile again at the reduced rate. `daily_cap_bypass: true` skips
   * the reduced rate; a carrier rejection still pauses the project.
   * Throws a 409 `LIST_ANALYSIS_IN_PROGRESS` while a contact list on the
   * project is being analyzed; wait for `analysis.status` `complete`. A 409
   * `LIST_ARCHIVED` names a list whose contacts were removed 12 months after
   * upload, and a 409 `NO_SENDABLE_CONTACTS` means the lists hold no contact
   * that can receive a text; both change nothing.
   */
  scheduleProject(
    id: string,
    body: ScheduleProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ScheduleProjectResult>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/schedule`, undefined, body, options);
  }

  /** POST /projects/{id}/unschedule */
  unscheduleProject(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<UnscheduleProjectResult>> {
    return this.request(
      'POST',
      `/projects/${encodeURIComponent(id)}/unschedule`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /projects/{id}/pause
   *
   * Stops an `active`, `sending`, or `scheduled` project. Already paused
   * returns 200 with the project's current `pause_reason`. Resume with
   * `scheduleProject`.
   */
  pauseProject(
    id: string,
    body?: PauseProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<PauseProjectResult>> {
    return this.request(
      'POST',
      `/projects/${encodeURIComponent(id)}/pause`,
      undefined,
      body,
      options,
    );
  }

  /**
   * POST /projects/{id}/start. Starts or resumes a triggered project (test it
   * first with `testProject`; stop it with `pauseProject`). Throws a 409
   * `CONFLICT` for a project that is not triggered. A tag trigger's first
   * start needs `audience`; any other project refuses it (400).
   */
  startProject(
    id: string,
    body?: StartProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<StartProjectResult>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/start`, undefined, body, options);
  }

  /**
   * POST /projects/{id}/end. Completes a triggered project; final. Recipients
   * still waiting are not sent. Throws a 409 `CONFLICT` if the project is not
   * triggered or was never started.
   */
  endProject(id: string, options?: RequestOptions): Promise<ApiResponse<EndProjectResult>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/end`, undefined, undefined, options);
  }

  /**
   * POST /projects/{id}/recipients. Adds one recipient to an active triggered
   * project. Resolves with `queued` (202, with `send_at`) or `already_entered`
   * (200, with `reason`). Throws a 409 `CONTACT_OPTED_OUT`, a 409 `CONFLICT`
   * (not triggered, or not active, which includes paused), a 422
   * `VALIDATION_ERROR` (`error.body.details` has `field` and `reason`), or a
   * 404 `PROJECT_NOT_FOUND`. Send `occurrence_id` so a retry of the same event
   * is a no-op.
   */
  addProjectRecipient(
    id: string,
    body: AddProjectRecipientRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<AddRecipientResponse>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/recipients`, undefined, body, options);
  }

  /** GET /projects/{id}/recipients. Keyset-paginated: the page is `data.data`, with `has_more` and `next_cursor`. With a filter, a page can hold fewer rows than `limit`, or none, while `has_more` is true. */
  listProjectRecipients(
    id: string,
    query: ListProjectRecipientsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<ProjectRecipient>>> {
    return this.request(
      'GET',
      `/projects/${encodeURIComponent(id)}/recipients`,
      {
        limit: query.limit,
        cursor: query.cursor,
        status: query.status,
        search: query.search,
        tag_id: query.tag_id,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /projects/{id}/hook. Mints the inbound hook URL for a triggered
   * project (any tool that can POST, such as Zapier, Make, or n8n). The URL is
   * shown only in this response and any previous URL stops working at once.
   */
  createProjectHook(id: string, options?: RequestOptions): Promise<ApiResponse<TriggerHookResponse>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/hook`, undefined, undefined, options);
  }

  /**
   * POST /projects/{id}/copy. Returns `403 ONBOARDING_INCOMPLETE` if the
   * organization's 14-day setup grace window has passed and the business
   * profile or funding step is still incomplete; see {@link createProject}.
   */
  copyProject(id: string, options?: RequestOptions): Promise<ApiResponse<CopyProjectResult>> {
    return this.request(
      'POST',
      `/projects/${encodeURIComponent(id)}/copy`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /projects/{id}/approve. Moves an `awaiting_approval` project to
   * `ready`. It never sends or schedules: call `scheduleProject` or
   * `startProject` next. Any other status is a 409 `INVALID_STATE_TRANSITION`.
   * While a required email approver has not approved, it is a 409
   * `PROJECT_APPROVERS_PENDING`: wait for them, or have an admin remove that approver.
   */
  approveProject(id: string, options?: RequestOptions): Promise<ApiResponse<ProjectDetail>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/approve`, undefined, undefined, options);
  }

  /** POST /projects/{id}/reject. Sends an `awaiting_approval` project back to `awaiting_test`. */
  rejectProject(
    id: string,
    body?: RejectProjectRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ProjectDetail>> {
    return this.request('POST', `/projects/${encodeURIComponent(id)}/reject`, undefined, body, options);
  }

  // -------------------------------------------------------------------------
  // Text templates
  // -------------------------------------------------------------------------

  /** GET /text-templates. One organization's saved scripts, newest first. */
  listTextTemplates(
    query: ListTextTemplatesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<TextTemplate>>> {
    return this.request(
      'GET',
      '/text-templates',
      {
        type: query.type,
        search: query.search,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /** POST /text-templates. A 409 `CONFLICT` when another template of the same type has the name. */
  createTextTemplate(
    body: CreateTextTemplateRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TextTemplate>> {
    return this.request('POST', '/text-templates', undefined, body, options);
  }

  /** GET /text-templates/{id} */
  getTextTemplate(id: string, options?: RequestOptions): Promise<ApiResponse<TextTemplate>> {
    return this.request('GET', `/text-templates/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /text-templates/{id}. `content` replaces the whole stored content, in
   * the shape the template's `type` takes.
   */
  updateTextTemplate(
    id: string,
    body: UpdateTextTemplateRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<TextTemplate>> {
    return this.request('PATCH', `/text-templates/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /text-templates/{id}. Needs an API key with the `public:delete`
   * permission (and `public:write`).
   */
  deleteTextTemplate(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/text-templates/${encodeURIComponent(id)}`, undefined, undefined, options);
  }


  // -------------------------------------------------------------------------
  // Conversations
  //
  // A conversation is one thread between one of the organization's sending
  // numbers and one contact, created by a project send. The API never
  // creates a conversation; it replies inside an existing one, from the
  // same number, on the same project. Lists are keyset paginated: page
  // until next_cursor is null, and never parse a cursor.
  // -------------------------------------------------------------------------

  /**
   * GET /conversations. Lists conversations that have at least one inbound
   * message, across every organization the key can access. Sorted by
   * last_inbound_at descending. There is no status filter; filter client side.
   */
  listConversations(
    query: ListConversationsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Conversation>>> {
    return this.request(
      'GET',
      '/conversations',
      {
        project_id: query.project_id,
        updated_since: query.updated_since,
        include_test: query.include_test !== undefined ? String(query.include_test) : undefined,
        reply_reaction: query.reply_reaction,
        reply_issue: query.reply_issue,
        reply_leaning: query.reply_leaning,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /** GET /conversations/{id} */
  getConversation(id: string, options?: RequestOptions): Promise<ApiResponse<Conversation>> {
    return this.request('GET', `/conversations/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * PATCH /conversations/{id}. Adds and removes inbox tags by name, marks the
   * conversation read, or closes and reopens it with `status`. Free. It never opts
   * anyone out: an opt-out tag is a 400.
   */
  updateConversation(
    id: string,
    body: UpdateConversationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<Conversation>> {
    return this.request('PATCH', `/conversations/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /** GET /conversations/{id}/messages. Newest first. Reading never marks the thread read in the dashboard. */
  listConversationMessages(
    id: string,
    query: ListConversationMessagesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<ConversationMessage>>> {
    return this.request(
      'GET',
      `/conversations/${encodeURIComponent(id)}/messages`,
      { limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  /**
   * POST /conversations/{id}/messages. Replies inside an existing conversation
   * from the same sending number, on the same project. 202 Accepted; final
   * delivery state arrives on the existing message.sent / message.delivered /
   * message.failed webhooks (no new webhook event). Quiet hours do not apply.
   * Send text, one `media_ids` entry, or both (at least one is required): SMS
   * per segment without media, one flat-rate MMS with. On a 503 SEND_ENQUEUE_FAILED nothing was sent or
   * charged, so it is safe to retry the same call. Returns
   * `409 SENDING_PAUSED` if sending is paused for the organization or
   * platform-wide; `error.body.details.scope` is `'organization' | 'platform'`.
   * A public link shortener or numeric IP address link in `text` is a 400.
   *
   * `check_only: true` only checks the wording: nothing is sent or charged, and the
   * answer holds `warnings`. With an `idempotencyKey` of your own, use a different one
   * for the send.
   */
  replyToConversation(
    id: string,
    body: CheckReplyRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<CheckReplyResult>>;
  replyToConversation(
    id: string,
    body: ReplyToConversationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ReplyToConversationResult>>;
  replyToConversation(
    id: string,
    body: ReplyToConversationRequest | CheckReplyRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ReplyToConversationResult | CheckReplyResult>> {
    return this.request(
      'POST',
      `/conversations/${encodeURIComponent(id)}/messages`,
      undefined,
      body,
      options,
    );
  }

  // -------------------------------------------------------------------------
  // Drafts and generations
  // -------------------------------------------------------------------------

  /** GET /drafts. AI replies, newest first. Keyset paginated: page until `next_cursor` is null. */
  listDrafts(
    query: ListDraftsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Draft>>> {
    return this.request(
      'GET',
      '/drafts',
      {
        organization_id: query.organization_id,
        project_id: query.project_id,
        conversation_id: query.conversation_id,
        status: query.status,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /** GET /drafts/{id} */
  getDraft(id: string, options?: RequestOptions): Promise<ApiResponse<Draft>> {
    return this.request('GET', `/drafts/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /drafts. Submits a reply your own AI wrote; it waits as the
   * conversation's pending draft and is not sent until approved. Throws a 409
   * `DRAFT_ALREADY_PENDING` (`details.draft_id`) or a 400 `DRAFT_REFUSED`
   * (`details.reason`).
   */
  submitDraft(body: SubmitDraftRequest, options?: RequestOptions): Promise<ApiResponse<Draft>> {
    return this.request('POST', '/drafts', undefined, body, options);
  }

  /**
   * POST /drafts/{id}/approve. SENDS a real text and charges for it. A draft is
   * sent once: a second approval throws a 409 `DRAFT_NOT_PENDING`. A pending
   * draft is rewritten in place when the person texts again, so pass the
   * `updated_at` you read: a draft that changed since throws a 409
   * `DRAFT_CHANGED` and nothing is sent.
   */
  approveDraft(
    id: string,
    body: ApproveDraftRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<Draft>> {
    return this.request('POST', `/drafts/${encodeURIComponent(id)}/approve`, undefined, body, options);
  }

  /** POST /drafts/{id}/reject. The draft is never sent. */
  rejectDraft(id: string, options?: RequestOptions): Promise<ApiResponse<Draft>> {
    return this.request('POST', `/drafts/${encodeURIComponent(id)}/reject`, undefined, undefined, options);
  }

  /**
   * POST /generations. Writes broadcast texts (charged one AI reply), one email
   * (charged one email draft, only when the answer carries it) or a report
   * summary (free). A charge is made once per idempotency key. Nothing is stored
   * or sent. Limited to 10 requests a minute per key. Retry a 502 with the same
   * `idempotencyKey`, except `EMAIL_DRAFT_MODEL_ERROR`, which takes a new one.
   *
   * An email can take a minute or two. If it is not ready the call throws a 409
   * `IDEMPOTENCY_CONFLICT` (the response carries `Retry-After`): wait, then send
   * the same request again with the same `idempotencyKey` to collect it. The
   * client does not wait or retry this by itself, so an email needs a key of
   * your own: without one the call throws before anything is sent. The key
   * keeps its email for 30 days.
   */
  createGeneration(
    body: CreateGenerationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<GenerationResult>> {
    if (body.kind === 'email_template') requireOwnKey(options, 'An email');
    return this.request('POST', '/generations', undefined, body, options);
  }

  // -------------------------------------------------------------------------
  // Analytics and billing
  // -------------------------------------------------------------------------

  /** GET /messages/stats */
  getMessageStats(
    query: GetMessageStatsQuery,
    options?: RequestOptions,
  ): Promise<ApiResponse<MessageStats>> {
    return this.request(
      'GET',
      '/messages/stats',
      {
        startDate: query.startDate,
        endDate: query.endDate,
        organizationId: query.organizationId,
        brandId: query.brandId,
        campaignId: query.campaignId,
      },
      undefined,
      options,
    );
  }

  /** GET /ledger/usage */
  getLedgerUsage(
    query: GetLedgerUsageQuery,
    options?: RequestOptions,
  ): Promise<ApiResponse<LedgerUsage>> {
    return this.request(
      'GET',
      '/ledger/usage',
      {
        startDate: query.startDate,
        endDate: query.endDate,
        organizationId: query.organizationId,
        brandId: query.brandId,
        campaignId: query.campaignId,
      },
      undefined,
      options,
    );
  }

  /** GET /ledger/usage/by-initiator */
  getLedgerUsageByInitiator(
    query: GetLedgerUsageByInitiatorQuery,
    options?: RequestOptions,
  ): Promise<ApiResponse<LedgerUsageByInitiator>> {
    return this.request(
      'GET',
      '/ledger/usage/by-initiator',
      {
        startDate: query.startDate,
        endDate: query.endDate,
        organizationId: query.organizationId,
      },
      undefined,
      options,
    );
  }

  /** GET /balance. What an organization has to spend, auto-recharge settings and saved cards. */
  getBalance(query: GetBalanceQuery = {}, options?: RequestOptions): Promise<ApiResponse<Balance>> {
    return this.request('GET', '/balance', { organization_id: query.organization_id }, undefined, options);
  }

  /**
   * PATCH /balance. Turns auto-recharge on or off or changes its amounts. The key
   * needs `public:billing`. A balance already below `threshold` is topped up
   * from the saved card within about a minute. A key with a daily add-funds limit may turn auto-recharge off; turning it on or changing its amounts is a 403.
   */
  updateBalance(body: UpdateBalanceRequest, options?: RequestOptions): Promise<ApiResponse<Balance>> {
    return this.request('PATCH', '/balance', undefined, body, options);
  }

  /**
   * POST /balance/add-funds. CHARGES the default saved card. The key needs
   * `public:billing`. After a timeout, a 502 `PAYMENT_UNCONFIRMED` or a 409
   * `IDEMPOTENCY_CONFLICT`, send the same request again, unchanged, with the
   * same `idempotencyKey`: a new key could charge the card a second time. A 422
   * `ADD_FUNDS_DAILY_CAP_REACHED` means the key's daily limit is reached and
   * nothing was charged; it resets at 00:00 UTC. A payment whose outcome is not
   * known stays counted, and the same-key retry is never counted twice or refused
   * by the limit. Reusing an `idempotencyKey` with a different amount is a 422
   * `IDEMPOTENCY_MISMATCH` and charges nothing.
   */
  addFunds(body: AddFundsRequest, options: IdempotentRequestOptions): Promise<ApiResponse<FundsPayment>> {
    requireOwnKey(options, 'Adding funds');
    return this.request('POST', '/balance/add-funds', undefined, body, options, false);
  }

  /**
   * POST /balance/card-link. A 30-minute page where a PERSON types a card for your key's own
   * organization: give them `url`. Card numbers never pass through the API. The key needs
   * `public:billing`. The link ends once a card is saved; read `payment_methods` from
   * `getBalance` to see it. A link never replaces a default card the organization already
   * has. It opens the card form 3 times at most (30 a day per organization). Each call makes a
   * new link; 10 an hour per key. 422 `ADD_FUNDS_UNAVAILABLE` when a parent organization
   * manages payments.
   */
  createCardLink(options?: Omit<RequestOptions, 'idempotencyKey'>): Promise<ApiResponse<CardLink>> {
    return this.request('POST', '/balance/card-link', undefined, undefined, options);
  }

  /** GET /ledger. Charges, payments, refunds and adjustments, newest first. */
  listLedgerEntries(
    query: ListLedgerEntriesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<LedgerEntry>>> {
    return this.request(
      'GET',
      '/ledger',
      {
        organization_id: query.organization_id,
        type: query.type,
        from: query.from,
        to: query.to,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /** GET /invoices. Monthly statements of the last 12 closed months, newest first. */
  listInvoices(
    query: ListInvoicesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Invoice>>> {
    return this.request(
      'GET',
      '/invoices',
      { organization_id: query.organization_id, limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  // -------------------------------------------------------------------------
  // Prices and exports
  // -------------------------------------------------------------------------

  /** GET /prices. What one organization pays for each product, sorted by `key`. Needs `public:billing`. */
  listPrices(query: ListPricesQuery = {}, options?: RequestOptions): Promise<ApiResponse<CursorPage<Price>>> {
    return this.request(
      'GET',
      '/prices',
      { organization_id: query.organization_id, limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  /** GET /exports. Newest first. Rows carry no download link; `getExport` does. */
  listExports(
    query: ListExportsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Export>>> {
    return this.request(
      'GET',
      '/exports',
      {
        type: query.type,
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
      },
      undefined,
      options,
    );
  }

  /**
   * POST /exports. Asks for a CSV. Free. Poll `getExport` until `status` is
   * `completed`. Limited to 30 requests a minute.
   */
  createExport(body: CreateExportRequest, options?: RequestOptions): Promise<ApiResponse<Export>> {
    return this.request('POST', '/exports', undefined, body, options);
  }

  /**
   * GET /exports/{id}. Once `completed`, `download_url` is a fresh link that
   * works for five minutes without an API key.
   */
  getExport(id: string, options?: RequestOptions): Promise<ApiResponse<Export>> {
    return this.request('GET', `/exports/${encodeURIComponent(id)}`, undefined, undefined, options);
  }


  // -------------------------------------------------------------------------
  // Webhook endpoints
  //
  // Keyset paginated like the email lists. The signing secret is returned only
  // by `createWebhookEndpoint` and `rotateWebhookEndpointSecret`.
  // -------------------------------------------------------------------------

  /** GET /webhook-endpoints. */
  listWebhookEndpoints(
    query: ListWebhookEndpointsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<WebhookEndpoint>>> {
    return this.request(
      'GET',
      '/webhook-endpoints',
      { organization_id: query.organization_id, limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  /**
   * GET /webhook-endpoints/{id}. `deliveries`, given beside the request options, adds
   * `recent_deliveries`.
   */
  getWebhookEndpoint(
    id: string,
    options?: RequestOptions & GetWebhookEndpointQuery,
  ): Promise<ApiResponse<WebhookEndpointWithDeliveries>> {
    return this.request(
      'GET',
      `/webhook-endpoints/${encodeURIComponent(id)}`,
      { deliveries: options?.deliveries },
      undefined,
      options,
    );
  }

  /**
   * POST /webhook-endpoints. `secret` is shown only here. The API does not
   * replay this call by idempotency key: if the response is lost, a retry with
   * the same `name` is a 409 `CONFLICT`; find the endpoint with
   * `listWebhookEndpoints` and rotate its secret. Needs a key with `public:read` as
   * well as `public:write`.
   */
  createWebhookEndpoint(
    body: CreateWebhookEndpointRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<WebhookEndpointWithSecret>> {
    return this.request('POST', '/webhook-endpoints', undefined, body, options);
  }

  /**
   * PATCH /webhook-endpoints/{id}. `enabled: true` turns an endpoint back on.
   * Events that happen while it is off are not sent later. Needs a key with
   * `public:read` as well as `public:write`.
   */
  updateWebhookEndpoint(
    id: string,
    body: UpdateWebhookEndpointRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<WebhookEndpoint>> {
    return this.request('PATCH', `/webhook-endpoints/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /webhook-endpoints/{id}. To stop events for a while instead, update
   * `enabled` to false. Needs an API key with the `public:delete` permission
   * (and `public:write`).
   */
  deleteWebhookEndpoint(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request(
      'DELETE',
      `/webhook-endpoints/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /webhook-endpoints/{id}/rotate-secret. The old secret stops being used
   * at once. The API does not replay this call by idempotency key: each call
   * makes a new secret, and the last one is the one in use.
   */
  rotateWebhookEndpointSecret(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<WebhookEndpointSecret>> {
    return this.request(
      'POST',
      `/webhook-endpoints/${encodeURIComponent(id)}/rotate-secret`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /webhook-endpoints/{id}/test. Queues one sample `message.sent` event
   * with `is_test: true`. No text is sent and nothing is charged.
   */
  testWebhookEndpoint(id: string, options?: RequestOptions): Promise<ApiResponse<TestWebhookEndpointResult>> {
    return this.request(
      'POST',
      `/webhook-endpoints/${encodeURIComponent(id)}/test`,
      undefined,
      undefined,
      options,
    );
  }

  // -------------------------------------------------------------------------
  // Email
  //
  // Write methods need the email entitlement on the organization and return
  // 403 ENTITLEMENT_REQUIRED without it. Lists are keyset paginated: page until
  // `next_cursor` is null, and never parse a cursor.
  // -------------------------------------------------------------------------

  /** GET /email/domains. */
  listEmailDomains(
    query: ListEmailDomainsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailDomain>>> {
    return this.request(
      'GET',
      '/email/domains',
      {
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
        search: query.search,
      },
      undefined,
      options,
    );
  }

  /** GET /email/domains/{id}. */
  getEmailDomain(id: string, options?: RequestOptions): Promise<ApiResponse<EmailDomain>> {
    return this.request(
      'GET',
      `/email/domains/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/domains. Free. `dns_records` fills in within about a minute:
   * read the domain again, publish the records, then call `verifyEmailDomain`.
   */
  createEmailDomain(
    body: CreateEmailDomainRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailDomain>> {
    return this.request('POST', '/email/domains', undefined, body, options);
  }

  /**
   * POST /email/domains/{id}/verify. Checks the DNS records now. The domain can
   * send once `status` is `active`. A repeated idempotency key returns the
   * earlier result.
   */
  verifyEmailDomain(id: string, options?: RequestOptions): Promise<ApiResponse<EmailDomain>> {
    return this.request(
      'POST',
      `/email/domains/${encodeURIComponent(id)}/verify`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * DELETE /email/domains/{id}. A 409 `CONFLICT` while it has senders,
   * `DOMAIN_MANAGED` for one bought through the platform. Needs an API key with
   * the `public:delete` permission (and `public:write`).
   */
  deleteEmailDomain(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/email/domains/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** GET /email/senders. Not paginated. The organization filter goes beside the request options. */
  listEmailSenders(
    options?: RequestOptions & ListEmailSendersQuery,
  ): Promise<ApiResponse<CursorPage<EmailSenderIdentity>>> {
    return this.request(
      'GET',
      '/email/senders',
      { organization_id: options?.organization_id },
      undefined,
      options,
    );
  }

  /** GET /email/senders/{id}. */
  getEmailSender(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailSenderIdentity>> {
    return this.request(
      'GET',
      `/email/senders/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/senders. Created as a `draft`; turn it on with
   * `updateEmailSender` and `{ status: 'active' }` once its domain is active.
   */
  createEmailSender(
    body: CreateEmailSenderRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailSenderIdentity>> {
    return this.request('POST', '/email/senders', undefined, body, options);
  }

  /**
   * PATCH /email/senders/{id}. `status` is sent on its own. Clearing a detail an
   * active sender needs pauses it, so read `status` in the response.
   */
  updateEmailSender(
    id: string,
    body: UpdateEmailSenderRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailSenderIdentity>> {
    return this.request('PATCH', `/email/senders/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /email/senders/{id}. Campaigns that use it cannot send. Needs an API
   * key with the `public:delete` permission (and `public:write`).
   */
  deleteEmailSender(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/email/senders/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /** GET /email/suppressions. */
  listEmailSuppressions(
    query: ListEmailSuppressionsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailSuppression>>> {
    return this.request(
      'GET',
      '/email/suppressions',
      { organization_id: query.organization_id, limit: query.limit, cursor: query.cursor, scope: query.scope },
      undefined,
      options,
    );
  }

  /**
   * POST /email/suppressions.
   * Up to 5000 addresses. Malformed ones come back in `invalid`, not as an
   * error; ones already suppressed for a stronger reason in `already_suppressed`.
   * Once GA, also returns `403 ENTITLEMENT_REQUIRED` if the organization is not
   * entitled to email; `error.body.details.entitlement` is `'email'`.
   */
  addEmailSuppressions(
    body: AddEmailSuppressionsRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<AddEmailSuppressionsResult>> {
    return this.request('POST', '/email/suppressions', undefined, body, options);
  }

  /**
   * DELETE /email/suppressions.
   * Needs an API key with the `public:delete` permission (and `public:write`);
   * other keys get a 403. Removing an address that was not suppressed is not an error. Once GA,
   * also returns `403 ENTITLEMENT_REQUIRED` if the organization is not
   * entitled to email; `error.body.details.entitlement` is `'email'`.
   */
  removeEmailSuppressions(
    body: RemoveEmailSuppressionsRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<RemoveEmailSuppressionsResult>> {
    return this.request('DELETE', '/email/suppressions', undefined, body, options);
  }

  /** GET /email/campaigns. */
  listEmailCampaigns(
    query: ListEmailCampaignsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailCampaign>>> {
    return this.request(
      'GET',
      '/email/campaigns',
      {
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
        status: query.status,
        search: query.search,
      },
      undefined,
      options,
    );
  }

  /**
   * GET /email/campaigns/{id}.
   * Additionally returns `blocked`: why this campaign will not schedule yet.
   */
  getEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<EmailCampaign>> {
    return this.request(
      'GET',
      `/email/campaigns/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/campaigns.
   * Once GA, also returns `403 ONBOARDING_INCOMPLETE` if the organization's
   * 14-day setup grace window has passed and the business profile or funding
   * step is still incomplete (see {@link createProject}), or
   * `403 ENTITLEMENT_REQUIRED` if the organization is not entitled to email;
   * `error.body.details.entitlement` is `'email'`.
   */
  createEmailCampaign(
    body: CreateEmailCampaignRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaign>> {
    return this.request('POST', '/email/campaigns', undefined, body, options);
  }

  /**
   * PATCH /email/campaigns/{id}. A change to the message, sender or audience
   * needs a new test send, and returns a `scheduled` campaign to `draft`: read
   * `status` in the response. A `compiling`, `sending` or `completed` campaign
   * is a 409 `CONFLICT`.
   */
  updateEmailCampaign(
    id: string,
    body: UpdateEmailCampaignRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaign>> {
    return this.request('PATCH', `/email/campaigns/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /email/campaigns/{id}. Deleting the first email of a sequence deletes
   * its follow-ups. A sending campaign is a 409 `CONFLICT`: pause it first.
   * Needs an API key with the `public:delete` permission (and `public:write`).
   */
  deleteEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/email/campaigns/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /email/campaigns/{id}/copy. A new draft with the content, sender and
   * settings, without the lists, schedule, test send or approval. Free.
   */
  copyEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<EmailCampaign>> {
    return this.request(
      'POST',
      `/email/campaigns/${encodeURIComponent(id)}/copy`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/campaigns/{id}/test. SENDS real email to the 1 to 5 addresses in
   * `to` and charges for it. Every campaign needs a test of its current content
   * before it can be scheduled. A 200 with an empty `sent` tested nothing.
   */
  testEmailCampaign(
    id: string,
    body: TestEmailCampaignRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaignTestSendResult>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/test`, undefined, body, options);
  }

  /**
   * POST /email/campaigns/{id}/approve. Moves an `awaiting_approval` campaign to
   * `ready`; call `scheduleEmailCampaign` next. It also approves a `paused` campaign
   * whose approval an edit cleared: the campaign stays `paused`, so resume it after.
   * That needs a test of the new content first (409 `EMAIL_CAMPAIGN_TEST_REQUIRED`).
   */
  approveEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<EmailCampaign>> {
    return this.request(
      'POST',
      `/email/campaigns/${encodeURIComponent(id)}/approve`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/campaigns/{id}/schedule.
   * Omit `scheduled_at` to send now. If this refuses, read `blocked` on the campaign.
   * A tag-triggered campaign's first start needs `audience`.
   * Once GA, also returns `403 ENTITLEMENT_REQUIRED` if the organization is
   * not entitled to email (`error.body.details.entitlement` is `'email'`), or
   * `409 SENDING_PAUSED` if sending is paused for the organization or
   * platform-wide (`error.body.details.scope` is `'organization' | 'platform'`).
   */
  scheduleEmailCampaign(
    id: string,
    body: ScheduleEmailCampaignRequest = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaign>> {
    return this.request(
      'POST',
      `/email/campaigns/${encodeURIComponent(id)}/schedule`,
      undefined,
      body,
      options,
    );
  }

  /**
   * POST /email/campaigns/{id}/unschedule.
   * Once GA, also returns `403 ENTITLEMENT_REQUIRED` if the organization is
   * not entitled to email; `error.body.details.entitlement` is `'email'`.
   */
  unscheduleEmailCampaign(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaign>> {
    return this.request(
      'POST',
      `/email/campaigns/${encodeURIComponent(id)}/unschedule`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/campaigns/{id}/pause. Pauses a `scheduled`, `compiling`, or
   * `sending` campaign with `pause_reason: 'api'` and no `resume_at`; the
   * platform never resumes an `api` pause by itself. Already paused returns
   * 200 with its own `pause_reason` kept and cancels a planned resume. Any
   * other status is a 409 `CONFLICT`. Works even while sending is suspended.
   * Takes no body; the reason is always `api`.
   */
  pauseEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<EmailCampaign>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/pause`, undefined, undefined, options);
  }

  /**
   * POST /email/campaigns/{id}/resume. Clears any pause reason and sends now,
   * or, with `resume_at` more than a minute ahead, keeps the campaign paused
   * and resumes it at that time (a later `pauseEmailCampaign` cancels the
   * plan). If the cause still holds the platform pauses it again (a
   * `provider_refused` pause returns after one more refused batch). Returns
   * `409 SENDING_PAUSED` if sending is suspended, `409
   * EMAIL_CAMPAIGN_TEST_REQUIRED` if content changed during the pause and was
   * not tested since, `409 EMAIL_CAMPAIGN_APPROVAL_REQUIRED` if that edit cleared
   * the approval (call `approveEmailCampaign`, then resume), a 409 `CONFLICT` for
   * `draft`, `awaiting_test`, `awaiting_approval`, `ready`, or `completed`, and 400
   * `VALIDATION_ERROR` for a `resume_at` in the past. Already running returns 200 unchanged.
   */
  resumeEmailCampaign(
    id: string,
    body: ResumeEmailCampaignInput = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaign>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/resume`, undefined, body, options);
  }

  /**
   * POST /email/campaigns/{id}/end. Completes a triggered campaign; final.
   * Throws a 409 `CONFLICT` unless it is a triggered campaign that is sending
   * or paused. To start one, call `scheduleEmailCampaign` with no `scheduled_at`.
   */
  endEmailCampaign(id: string, options?: RequestOptions): Promise<ApiResponse<EmailCampaign>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/end`, undefined, undefined, options);
  }

  /**
   * POST /email/campaigns/{id}/recipients. Adds one recipient to a triggered
   * campaign; same answers as `addProjectRecipient` (422 reasons name why the
   * address cannot be sent to).
   */
  addEmailCampaignRecipient(
    id: string,
    body: AddEmailCampaignRecipientRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<AddRecipientResponse>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/recipients`, undefined, body, options);
  }

  /**
   * GET /email/campaigns/{id}/recipients. Each recipient and what happened to
   * their email, newest first. `status` `not_sent` lists the people skipped, and
   * why, for 90 days after the campaign finishes.
   */
  listEmailCampaignRecipients(
    id: string,
    query: ListEmailCampaignRecipientsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailCampaignRecipient>>> {
    return this.request(
      'GET',
      `/email/campaigns/${encodeURIComponent(id)}/recipients`,
      { limit: query.limit, cursor: query.cursor, status: query.status },
      undefined,
      options,
    );
  }

  /** POST /email/campaigns/{id}/hook. Mints the inbound hook URL; see `createProjectHook`. */
  createEmailCampaignHook(id: string, options?: RequestOptions): Promise<ApiResponse<TriggerHookResponse>> {
    return this.request('POST', `/email/campaigns/${encodeURIComponent(id)}/hook`, undefined, undefined, options);
  }

  /** GET /email/campaigns/{id}/stats. Cached 60s. */
  getEmailCampaignStats(
    id: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaignStats>> {
    return this.request(
      'GET',
      `/email/campaigns/${encodeURIComponent(id)}/stats`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /email/campaigns/{id}/report. The totals, plus the breakdowns named in `sections`. */
  getEmailCampaignReport(
    id: string,
    query: GetEmailCampaignReportQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailCampaignReport>> {
    return this.request(
      'GET',
      `/email/campaigns/${encodeURIComponent(id)}/report`,
      { sections: query.sections },
      undefined,
      options,
    );
  }

  /** GET /email/templates. */
  listEmailTemplates(
    query: ListEmailTemplatesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailTemplate>>> {
    return this.request(
      'GET',
      '/email/templates',
      {
        organization_id: query.organization_id,
        limit: query.limit,
        cursor: query.cursor,
        search: query.search,
      },
      undefined,
      options,
    );
  }

  /** GET /email/templates/{id}. */
  getEmailTemplate(id: string, options?: RequestOptions): Promise<ApiResponse<EmailTemplate>> {
    return this.request(
      'GET',
      `/email/templates/${encodeURIComponent(id)}`,
      undefined,
      undefined,
      options,
    );
  }

  /**
   * POST /email/templates.
   *
   * The response carries `lint` alongside the saved template. The save
   * succeeds either way, but a campaign will not schedule while `lint.errors`
   * is non-empty, so read it here rather than at send time. Once GA, also
   * returns `403 ENTITLEMENT_REQUIRED` if the organization is not entitled
   * to email; `error.body.details.entitlement` is `'email'`.
   */
  createEmailTemplate(
    body: CreateEmailTemplateRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailTemplateWithLint>> {
    return this.request('POST', '/email/templates', undefined, body, options);
  }

  /**
   * PATCH /email/templates/{id}. `content` replaces the whole body; campaigns
   * already made from the template keep theirs. New `content` for a template
   * built in the visual designer is a 409 `CONFLICT`.
   */
  updateEmailTemplate(
    id: string,
    body: UpdateEmailTemplateRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailTemplateWithLint>> {
    return this.request('PATCH', `/email/templates/${encodeURIComponent(id)}`, undefined, body, options);
  }

  /**
   * DELETE /email/templates/{id}. Campaigns created from it keep their content.
   * Needs an API key with the `public:delete` permission (and `public:write`).
   */
  deleteEmailTemplate(id: string, options?: RequestOptions): Promise<ApiResponse<DeletedResult>> {
    return this.request('DELETE', `/email/templates/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /email/templates/{id}/test. SENDS real email to the 1 to 5 addresses in
   * `to` and charges for it. It does not count as the test a campaign needs; use
   * `testEmailCampaign` for that.
   */
  testEmailTemplate(
    id: string,
    body: TestEmailTemplateRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<EmailTestSendResult>> {
    return this.request('POST', `/email/templates/${encodeURIComponent(id)}/test`, undefined, body, options);
  }

  // -------------------------------------------------------------------------
  // Paging
  // -------------------------------------------------------------------------

  /**
   * Walks every page of a cursor list and yields its rows. Pass any list method
   * that takes a cursor, unbound: `client.paginate(client.listBrandsPage)`.
   * The second argument takes that list's filters. For a list under an id, wrap it
   * and put the filters inside:
   * `client.paginate((query) => client.listContactListMembers(id, query))`.
   */
  async *paginate<Query extends CursorQuery | undefined = CursorQuery, Row = unknown>(
    list: (query: Query, options?: RequestOptions) => Promise<ApiResponse<CursorPage<Row>>>,
    // NoInfer: the filters are checked against the list method, not the method against them.
    query?: NoInfer<NonNullable<Query>>,
    options?: RequestOptions,
  ): AsyncGenerator<Row, void, undefined> {
    let cursor = query?.cursor;
    do {
      const { data: page } = await list.call(this, { ...query, cursor } as Query, options);
      yield* page.data;
      cursor = page.next_cursor ?? undefined;
    } while (cursor !== undefined);
  }

  // -------------------------------------------------------------------------
  // Transport
  // -------------------------------------------------------------------------

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    query?: Record<string, QueryValue>,
    body?: unknown,
    options: RequestOptions = {},
    retryServerErrors = true,
    anonymous?: Anonymous,
  ): Promise<ApiResponse<T>> {
    const response = await this.send(
      method,
      path,
      query,
      body,
      options,
      'application/json',
      retryServerErrors,
      anonymous,
    );
    return (await response.json()) as ApiResponse<T>;
  }

  /** The lists that return a whole array without a cursor return pages once one is sent. */
  private requestPage<Row>(
    path: string,
    query: CursorQuery,
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<Row>>> {
    return this.request(
      'GET',
      path,
      { ...(query as Record<string, QueryValue>), cursor: query.cursor ?? 'start' },
      undefined,
      options,
    );
  }

  /**
   * Sends a request with retries and returns the successful Response; throws
   * PoliticalCommsError otherwise. `retryServerErrors` is false for the paid
   * calls and the submits that reach a registry, a carrier or Campaign Verify:
   * a retry seconds after an unconfirmed call can be refused with a 409, which
   * would hide the 5xx that says what to do next, and a repeated PIN request
   * messages the contact again.
   */
  private async send(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions,
    accept: string,
    retryServerErrors = true,
    anonymous?: Anonymous,
  ): Promise<Response> {
    const url = new URL(this.baseUrl + path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
    }

    const headers: Record<string, string> = {
      ...credentials(this.apiKey, anonymous),
      Accept: accept,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    // The sign-up limits are hourly and daily: waiting one out would hang the caller.
    const maxRetries = anonymous && method === 'POST' ? 0 : this.maxRetries;
    if (!anonymous && !UNKEYED_POSTS.has(path) && (method === 'POST' || method === 'PATCH')) {
      // Generated once so retries replay the same key and the API can
      // deduplicate the write.
      headers['Idempotency-Key'] = options.idempotencyKey ?? crypto.randomUUID();
    } else if (method === 'DELETE' && options.idempotencyKey !== undefined) {
      // DELETEs accept an optional Idempotency-Key but never auto-generate one.
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: options.signal,
        });
      } catch (cause) {
        if (cause instanceof Error && cause.name === 'AbortError') throw cause;
        const message = cause instanceof Error ? cause.message : String(cause);
        throw new PoliticalCommsError(`Network request failed: ${message}`, 'NETWORK_ERROR', 0, undefined);
      }

      this.captureRateLimit(response);

      if (response.ok) {
        return response;
      }

      const rawBody = await response.text();
      let parsedBody: unknown;
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        parsedBody = undefined;
      }

      if (attempt < maxRetries) {
        if (response.status === 429) {
          await sleep(this.rateLimitDelayMs(response, attempt));
          continue;
        }
        if (retryServerErrors && RETRYABLE_STATUS.has(response.status)) {
          await sleep(backoffDelayMs(attempt));
          continue;
        }
      }

      const errorBody = parsedBody as { error?: unknown; code?: unknown } | undefined;
      const message =
        typeof errorBody?.error === 'string' && errorBody.error.length > 0
          ? errorBody.error
          : `Request failed with status ${response.status}`;
      const code =
        typeof errorBody?.code === 'string' && errorBody.code.length > 0
          ? errorBody.code
          : `HTTP_${response.status}`;
      throw new PoliticalCommsError(message, code, response.status, parsedBody ?? rawBody);
    }
  }

  private captureRateLimit(response: Response): void {
    const limit = Number(response.headers.get('X-RateLimit-Limit'));
    const remaining = Number(response.headers.get('X-RateLimit-Remaining'));
    const reset = Number(response.headers.get('X-RateLimit-Reset'));
    if (response.headers.get('X-RateLimit-Limit') !== null && Number.isFinite(limit)) {
      this.lastRateLimit = { limit, remaining, reset };
    }
  }

  /**
   * For 429s: Retry-After (relative seconds, immune to clock skew) wins, then
   * the X-RateLimit-Reset timestamp, then exponential backoff.
   */
  private rateLimitDelayMs(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get('Retry-After'));
    if (response.headers.get('Retry-After') !== null && Number.isFinite(retryAfter) && retryAfter > 0) {
      return retryAfter * 1_000;
    }
    const reset = Number(response.headers.get('X-RateLimit-Reset'));
    if (Number.isFinite(reset) && reset > 0) {
      const waitMs = reset * 1_000 - Date.now();
      if (waitMs > 0) return waitMs;
      return BACKOFF_BASE_MS;
    }
    return backoffDelayMs(attempt);
  }
}

function backoffDelayMs(attempt: number): number {
  const capped = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
  // Full-ish jitter: 50 to 100 percent of the capped delay.
  return capped * (0.5 + Math.random() * 0.5);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
