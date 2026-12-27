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
  ListEmailSuppressionsQuery,
  ListEmailTemplatesQuery,
  RemoveEmailSuppressionsRequest,
  RemoveEmailSuppressionsResult,
  ResumeEmailCampaignInput,
  ScheduleEmailCampaignRequest,
  TestEmailCampaignResult,
} from './types';

const DEFAULT_BASE_URL = 'https://api.politicalcomms.com/v1';
/** Default retries after the first attempt, so 5 attempts total. */
const DEFAULT_MAX_RETRIES = 4;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_CAP_MS = 60_000;
const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);

export interface PoliticalCommsClientOptions {
  /** API key (pc_live_*). Defaults to the POLITICAL_COMMS_API_KEY environment variable. */
  apiKey?: string;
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

export class PoliticalCommsClient {
  readonly baseUrl: string;

  /**
   * Rate limit state from the most recent response, parsed from the
   * X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset headers.
   * Null until the first response is received.
   */
  lastRateLimit: RateLimitState | null = null;

  private readonly apiKey: string;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: PoliticalCommsClientOptions = {}) {
    const apiKey =
      options.apiKey ??
      (typeof process !== 'undefined' ? process.env?.POLITICAL_COMMS_API_KEY : undefined);
    if (!apiKey) {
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
  // Organizations and hierarchy
  // -------------------------------------------------------------------------

  /** GET /organizations */
  listOrganizations(options?: RequestOptions): Promise<ApiResponse<Organization[]>> {
    return this.request('GET', '/organizations', undefined, undefined, options);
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

  /** GET /campaigns */
  listCampaigns(
    query: ListCampaignsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<Campaign[]>> {
    return this.request(
      'GET',
      '/campaigns',
      { organization_id: query.organization_id, brand_id: query.brand_id },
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

  /** GET /contact-lists/{id} */
  getContactList(id: string, options?: RequestOptions): Promise<ApiResponse<ContactListDetail>> {
    return this.request('GET', `/contact-lists/${encodeURIComponent(id)}`, undefined, undefined, options);
  }

  /**
   * POST /contact-lists/import
   *
   * The one list import: send `phone_column`, `email_column`, or both. The
   * server fetches `source_url` and returns 202; branch on `purpose` in the
   * result, because a `do_not_contact` import returns no `list_id`. `consent`
   * is optional and allowed only for an `audience` list with emails. With
   * `merge_tags`, phones map only the named columns while emails also map
   * every remaining column. Poll `getContactList` for
   * the phone side (`import`) and the email side (`email.status`).
   */
  importContactList(
    body: ImportContactListRequest,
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

  // -------------------------------------------------------------------------
  // Tags
  // -------------------------------------------------------------------------

  /** GET /tags. Every tag of one organization, sorted by name; not paginated. */
  listTags(query: ListTagsQuery = {}, options?: RequestOptions): Promise<ApiResponse<Tag[]>> {
    return this.request('GET', '/tags', { organization_id: query.organization_id }, undefined, options);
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

  /** GET /projects/{id}/recipients. Keyset-paginated: the page is `data.data`, with `has_more` and `next_cursor`. */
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
   */
  replyToConversation(
    id: string,
    body: ReplyToConversationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<ReplyToConversationResult>> {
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
   * POST /generations. Writes broadcast texts (charged one AI reply, once per
   * idempotency key) or a report summary (free). Nothing is stored or sent.
   * Limited to 10 requests a minute per key. Retry a 502 with the same
   * `idempotencyKey` so it is not charged twice.
   */
  createGeneration(
    body: CreateGenerationRequest,
    options?: RequestOptions,
  ): Promise<ApiResponse<GenerationResult>> {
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

  // -------------------------------------------------------------------------
  // Webhook endpoints
  //
  // Read-only: endpoints (and their signing secret) are created and edited in
  // the dashboard. Keyset paginated like the email lists.
  // -------------------------------------------------------------------------

  /** GET /webhook-endpoints. */
  listWebhookEndpoints(
    query: ListWebhookEndpointsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<WebhookEndpoint>>> {
    return this.request(
      'GET',
      '/webhook-endpoints',
      { limit: query.limit, cursor: query.cursor },
      undefined,
      options,
    );
  }

  /** GET /webhook-endpoints/{id}. */
  getWebhookEndpoint(id: string, options?: RequestOptions): Promise<ApiResponse<WebhookEndpoint>> {
    return this.request(
      'GET',
      `/webhook-endpoints/${encodeURIComponent(id)}`,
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
      { limit: query.limit, cursor: query.cursor, search: query.search },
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

  /** GET /email/senders. Not paginated. */
  listEmailSenders(
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailSenderIdentity>>> {
    return this.request('GET', '/email/senders', undefined, undefined, options);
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

  /** GET /email/suppressions. */
  listEmailSuppressions(
    query: ListEmailSuppressionsQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailSuppression>>> {
    return this.request(
      'GET',
      '/email/suppressions',
      { limit: query.limit, cursor: query.cursor, scope: query.scope },
      undefined,
      options,
    );
  }

  /**
   * POST /email/suppressions.
   * Up to 5000 addresses. Malformed ones come back in `invalid`, not as an
   * error. Once GA, also returns `403 ENTITLEMENT_REQUIRED` if the
   * organization is not entitled to email; `error.body.details.entitlement`
   * is `'email'`.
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
   * not tested since, a 409 `CONFLICT` for `draft`, `awaiting_test`,
   * `awaiting_approval`, `ready`, or `completed`, and 400 `VALIDATION_ERROR`
   * for a `resume_at` in the past. Already running returns 200 unchanged.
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

  /** GET /email/templates. */
  listEmailTemplates(
    query: ListEmailTemplatesQuery = {},
    options?: RequestOptions,
  ): Promise<ApiResponse<CursorPage<EmailTemplate>>> {
    return this.request(
      'GET',
      '/email/templates',
      { limit: query.limit, cursor: query.cursor, search: query.search },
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

  // -------------------------------------------------------------------------
  // Transport
  // -------------------------------------------------------------------------

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    query?: Record<string, QueryValue>,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const response = await this.send(method, path, query, body, options, 'application/json');
    return (await response.json()) as ApiResponse<T>;
  }

  /** Sends a request with retries and returns the successful Response; throws PoliticalCommsError otherwise. */
  private async send(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions,
    accept: string,
  ): Promise<Response> {
    const url = new URL(this.baseUrl + path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
    }

    const headers: Record<string, string> = {
      'X-API-Key': this.apiKey,
      Accept: accept,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method === 'POST' || method === 'PATCH') {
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

      if (attempt < this.maxRetries) {
        if (response.status === 429) {
          await sleep(this.rateLimitDelayMs(response, attempt));
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status)) {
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
