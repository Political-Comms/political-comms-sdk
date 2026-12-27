/**
 * Types matching the Political Comms OpenAPI 3.1 specification v1.1.0
 * (https://politicalcomms.com/openapi.json), which is reconciled against the
 * live production API. Response object schemas in the spec allow additional
 * properties, so every entity carries an index signature; fields not
 * documented in the spec are typed as unknown.
 */

/** Standard success envelope. Every 2xx response is `{ success, data }`. */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  [key: string]: unknown;
}

/**
 * Standard error body for 4xx/5xx responses produced by the API error
 * handler. 401s and permission 403s from the authentication layer instead
 * return `{ error, message }` with no code, and 429s return a
 * rate-limit-specific body with a `retryAfter` field.
 */
export interface ErrorResponse {
  error: string;
  code: string;
  correlationId?: string;
  /**
   * An array of field-level issues for VALIDATION_ERROR; an object for other
   * codes (e.g. insufficient-balance shortfall, or, for
   * `ONBOARDING_INCOMPLETE`, `{ missingSteps: ('profile' | 'funding')[],
   * onboardingUrl: string }`). For `ENTITLEMENT_REQUIRED`,
   * `{ entitlement: string }` naming the missing entitlement key (e.g.
   * `'email'`). For `SENDING_PAUSED`,
   * `{ scope: 'organization' | 'platform' }`.
   */
  details?: unknown;
  [key: string]: unknown;
}

/** Per-request options accepted by every client method. */
export interface RequestOptions {
  /**
   * Idempotency-Key header value for POST, PATCH, and DELETE requests. For
   * POST and PATCH the client generates a UUID automatically when omitted;
   * for DELETE the header is sent only when a key is supplied. The API
   * returns the cached first response when the same key is replayed.
   */
  idempotencyKey?: string;
  /** AbortSignal to cancel the request. */
  signal?: AbortSignal;
}

/** Rate limit state parsed from the most recent response headers. */
export interface RateLimitState {
  /** X-RateLimit-Limit: requests allowed per hour. */
  limit: number;
  /** X-RateLimit-Remaining: requests left in the current window. */
  remaining: number;
  /** X-RateLimit-Reset: Unix timestamp (seconds) when the window resets. */
  reset: number;
}

// ---------------------------------------------------------------------------
// Organizations and hierarchy
// ---------------------------------------------------------------------------

export interface Organization {
  id?: string;
  display_name?: string;
  /** null for a root organization. */
  parent_org_name?: string | null;
  status?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface HierarchyCampaign {
  id?: string;
  name?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface HierarchyBrand {
  id?: string;
  name?: string;
  status?: string;
  organizationId?: string;
  createdAt?: string;
  updatedAt?: string;
  campaigns?: HierarchyCampaign[];
  [key: string]: unknown;
}

/** Organization node in the hierarchy tree. Note: camelCase field names. */
export interface HierarchyNode {
  id?: string;
  name?: string;
  /** null for the root organization of the returned tree. */
  parentId?: string | null;
  status?: string;
  contactEmail?: string | null;
  contactFirstName?: string | null;
  contactLastName?: string | null;
  createdAt?: string;
  updatedAt?: string;
  brands?: HierarchyBrand[];
  childOrganizations?: HierarchyNode[];
  [key: string]: unknown;
}

export interface GetHierarchyQuery {
  /** Filter to a specific descendant organization. */
  organizationId?: string;
}

// ---------------------------------------------------------------------------
// Brands, campaigns, tracking domains, phone numbers
// ---------------------------------------------------------------------------

export interface Brand {
  id?: string;
  brand_name?: string;
  org_id?: string;
  org_name?: string;
  /** null until the brand is registered with TCR. */
  tcr_brand_id?: string | null;
  status?: string;
  identity_status?: string | null;
  /** Short internal note set in the dashboard or bulk CSV import; null when unset. */
  notes?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

export interface ListBrandsQuery {
  organization_id?: string;
}

export interface Campaign {
  id?: string;
  name?: string;
  brand_id?: string;
  brand_name?: string;
  org_id?: string;
  org_name?: string;
  /**
   * Registration status reported by the registrar (for example
   * `MNO_PROVISIONED`); null until the campaign is submitted for registration.
   * The campaign's lifecycle status is `status` in GET /hierarchy.
   */
  campaign_status?: string | null;
  /** Short internal note set in the dashboard; null when unset. */
  notes?: string | null;
  /** Custom text added before or after the automatic STOP reply; null when stock. */
  optout_reply_prefix?: string | null;
  optout_reply_suffix?: string | null;
  /** Custom text added before or after the automatic START reply; null when stock. */
  optin_reply_prefix?: string | null;
  optin_reply_suffix?: string | null;
  /** Extra STOP keywords beyond the stock set; [] when stock. */
  optout_keywords?: string[];
  /** Extra START keywords beyond the stock set; [] when stock. */
  optin_keywords?: string[];
  created_at?: string;
  [key: string]: unknown;
}

/**
 * GET /campaigns/{id}/throughput response. The two carrier lanes are
 * independent. `t_mobile` is null whenever the brand has no T-Mobile daily
 * limit on file (political brands have none today); `att` is null only when
 * the campaign has no AT&T rate on file. A null inside means not known right
 * now, never zero.
 */
export interface CampaignThroughput {
  campaign_id: string;
  brand_id: string;
  /** True if either lane applies. False (both lanes null) when the campaign has neither. */
  carrier_metered: boolean;
  /** Null when the brand has no T-Mobile daily limit on file; when present `daily_cap` is always an integer. The cap, `used_today` and `remaining_today` are message parts (160-character SMS segments; an MMS is one). */
  t_mobile: {
    daily_cap: number;
    /** Message parts counted against the cap today. Null when today's usage is temporarily unavailable. */
    used_today: number | null;
    /** Null when `used_today` is null. */
    remaining_today: number | null;
    /** The current Pacific day (YYYY-MM-DD); the cap resets at midnight Pacific. */
    pacific_day: string;
  } | null;
  /** Null only when the campaign has no AT&T rate on file; `sms_tpm` and `mms_tpm` can each be null. AT&T counts message parts: a two-part text counts twice. AT&T traffic is sent right away and delivered at this rate, usually within about an hour; only in the last 90 minutes of the recipients' sending window are AT&T recipients that could not be delivered before the window closes held back. */
  att: {
    /** SMS message parts per minute. */
    sms_tpm: number | null;
    /** MMS messages per minute (a picture message counts once). */
    mms_tpm: number | null;
  } | null;
}

export interface ListCampaignsQuery {
  organization_id?: string;
  brand_id?: string;
}

export type LinkDomainHealthStatus = "healthy" | "listed" | "blocked" | "low_clicks" | "unchecked";

/** One network and message type with a problem on a link domain. */
export interface LinkDomainHealthFlag {
  /** Carrier name, such as Verizon. */
  carrier: string;
  protocol: "sms" | "mms" | "rcs";
  reason: "blocked" | "low_clicks";
}

/**
 * How the link domain is doing with carriers, checked daily. listed: the spam list check
 * flags the domain, so texts carrying it can be filtered. blocked: carriers rejected a
 * meaningful share of real sends on the named network and message type. low_clicks:
 * recipients there click far less than on others, a sign texts are not arriving.
 * unchecked: the spam list check has not answered yet. Precedence: listed, blocked,
 * low_clicks, healthy, unchecked.
 */
export interface LinkDomainHealth {
  status: LinkDomainHealthStatus;
  /** When the spam list check last answered for this domain. */
  checked_at: string | null;
  /** The spam list check result; unknown until it answers. */
  reputation: "clean" | "listed" | "unknown";
  /** Each network and message type with a problem. Always present, possibly empty. */
  flags: LinkDomainHealthFlag[];
}

/** Tracking domain owned by one of your accessible organizations. */
export interface OwnedTrackingDomain {
  id?: string;
  domain?: string;
  source: "own";
  /** Always "active"; only active domains are listed. */
  status?: string;
  verified_at?: string | null;
  created_at?: string;
  /** Short internal note set on the Domains page; null when unset. Owned rows only. */
  notes?: string | null;
  health: LinkDomainHealth;
  [key: string]: unknown;
}

/**
 * Tracking domain inherited from a parent organization that shares it with
 * sub-organizations. Only id, domain, source, and health are returned.
 */
export interface InheritedTrackingDomain {
  id?: string;
  domain?: string;
  source: "inherited";
  health: LinkDomainHealth;
  [key: string]: unknown;
}

/** Discriminate on the `source` field. */
export type TrackingDomain = OwnedTrackingDomain | InheritedTrackingDomain;

export interface ListTrackingDomainsQuery {
  organization_id?: string;
}

export type PhoneNumberChannel = "10dlc" | "toll-free" | "short-code" | "rcs";
export type PhoneNumberOwnerType =
  "campaign" | "toll_free_registration" | "short_code" | "unassigned";

export interface PhoneNumber {
  id?: string;
  number?: string;
  channel?: string;
  owner_type?: string;
  campaign_id?: string | null;
  campaign_name?: string | null;
  brand_id?: string | null;
  brand_name?: string | null;
  toll_free_verification_id?: string | null;
  tf_verification_status?: string | null;
  toll_free_registration_name?: string | null;
  toll_free_business_name?: string | null;
  org_id?: string;
  org_name?: string;
  status?: string;
  /** When this organization acquired the number. A number released and purchased again is a new record with a new `id`. */
  created_at?: string;
  /** True when an ancestor organization shared this number with `org_id` under `nickname`. Owner names and `brand_id` are null on shared rows. */
  shared?: boolean;
  /** The sharing organization's nickname for the number; null on owned rows. */
  nickname?: string | null;
  [key: string]: unknown;
}

export interface ListPhoneNumbersQuery {
  organization_id?: string;
  brand_id?: string;
  campaign_id?: string;
  channel?: PhoneNumberChannel;
  owner_type?: PhoneNumberOwnerType;
}

// ---------------------------------------------------------------------------
// Toll-free verifications
// ---------------------------------------------------------------------------

export type TollFreeVerificationStatus =
  "draft" | "In Progress" | "Verified" | "Rejected";

export interface TollFreeVerification {
  id?: string;
  name?: string;
  /** Verbatim carrier casing, e.g. "In Progress". */
  status?: string;
  verification_request_id?: string | null;
  org_id?: string;
  org_name?: string;
  business_name?: string | null;
  use_case?: string | null;
  phone_number_count?: number;
  submitted_at?: string | null;
  verified_at?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

export interface TollFreeVerificationDetail extends TollFreeVerification {
  phone_number_ids?: string[];
  rejection_reason?: string | null;
  updated_at?: string;
}

export interface ListTollFreeVerificationsQuery {
  organization_id?: string;
  status?: TollFreeVerificationStatus;
}

// ---------------------------------------------------------------------------
// Contact lists
// ---------------------------------------------------------------------------

/**
 * Which channels a list reaches: `text` when it holds phone numbers, `email`
 * when it holds email addresses.
 */
export type ContactListChannel = "text" | "email";

export type ContactListEmailSourceType = "uploaded" | "segmented" | "winred" | "anedot";

export interface ContactListEmailCounts {
  total?: number;
  sendable?: number;
  bounced?: number;
  complained?: number;
  unsubscribed?: number;
  invalid?: number;
  suppressed_global?: number;
  [key: string]: unknown;
}

/** Why an import side failed, safe to show an end user. */
export interface ContactListImportError {
  /** Stable: a fixable reason such as `TAG_COLUMN_TOO_MANY_TAGS`, `IMPORT_FAILED` for an internal failure, or after a phone-type analysis that could not finish `LOOKUP_STOPPED_REFUNDED`, `LOOKUP_STOPPED` or `LOOKUP_REFUND_REVIEW` (analyze the list again). */
  code: string;
  message: string;
}

/** The email side of a list. `status` is the email import status: poll GET /contact-lists/{id} until it is `ready`. */
export interface ContactListEmail {
  description?: string | null;
  source_type?: ContactListEmailSourceType;
  status?: "processing" | "ready" | "failed" | "archived";
  /** null = organization-wide; set = only campaigns on that sending domain may use the list. */
  email_domain_id?: string | null;
  /** True for a list you did not collect yourself; it warms up more slowly. */
  acquired?: boolean | null;
  sunset_enabled?: boolean | null;
  quality_grade?: "green" | "yellow" | "red" | null;
  /** Null unless `status` is `failed`; never null when it is. */
  error?: ContactListImportError | null;
  counts?: ContactListEmailCounts;
  /** Addresses removed before joining, by reason. */
  removed_at_upload?: Record<string, number>;
  last_send_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface ContactList {
  id?: string;
  name?: string;
  brand_id?: string | null;
  brand_name?: string | null;
  org_id?: string;
  org_name?: string;
  channels?: ContactListChannel[];
  /** The email side; null when the list has none. */
  email?: ContactListEmail | null;
  created_at?: string;
  [key: string]: unknown;
}

export type ContactListImportStatus =
  "uploading" | "processing" | "ready" | "failed";
export type ContactListAnalysisStatus =
  "not_started" | "processing" | "complete" | "failed";

export interface ContactListImportSection {
  status?: ContactListImportStatus;
  /** Import progress percentage (0-100). Rises while the list is importing, capped at 99 until the import finishes; always 100 once status is ready. */
  progress?: number;
  total_rows?: number | null;
  total_contacts?: number | null;
  clean_contacts?: number | null;
  duplicate_count?: number | null;
  bad_number_count?: number | null;
  opted_out_count?: number | null;
  processing_started_at?: string | null;
  processing_completed_at?: string | null;
  /** Null unless `status` is `failed`; never null when it is. */
  error?: ContactListImportError | null;
  [key: string]: unknown;
}

export interface ContactListAnalysisSection {
  status?: ContactListAnalysisStatus;
  analyzed_numbers?: number;
  /** Present only after at least one number has been analyzed. */
  breakdown?: {
    mobile?: number;
    landline?: number;
    voip?: number;
    invalid?: number;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface ContactListMergeTag {
  /** The merge tag name; use it in message content as `{tag}`. */
  tag?: string;
  /** The CSV column the tag reads. */
  column?: string;
  /** True for a standard field such as first_name; false for a custom tag. */
  standard?: boolean;
}

/**
 * Single-list read. Note the different field names from the list endpoint:
 * list_id (not id) and organization_id (not org_id).
 */
export interface ContactListDetail {
  list_id?: string;
  name?: string;
  brand_id?: string | null;
  organization_id?: string | null;
  /** True when the list was created through POST /contact-lists/import. */
  imported_via_api?: boolean;
  channels?: ContactListChannel[];
  created_at?: string;
  /** The merge tags this list offers, one per mapped column; after an import without `merge_tags`, the tags assigned automatically. */
  available_merge_tags?: ContactListMergeTag[];
  import?: ContactListImportSection;
  analysis?: ContactListAnalysisSection;
  /** API URLs (send your X-API-Key; they do not expire). */
  downloads?: ContactListDownloads;
  /** The email side; null when the list has none. `email.status` replaces polling a separate email list. */
  email?: ContactListEmail | null;
  [key: string]: unknown;
}

export type ContactListDownloadType = "original" | "analyzed";

export interface ContactListDownloads {
  original_url?: string;
  /** Null until `analysis.status` is `complete`. */
  analyzed_url?: string | null;
  [key: string]: unknown;
}

export interface ListContactListsQuery {
  organization_id?: string;
  brand_id?: string;
  /** `text` (the default) lists the lists that hold phone numbers, `email` the ones that hold addresses, `all` both. */
  channel?: ContactListChannel | "all";
}

export interface MergeTagCustomField {
  csv_column?: string;
  merge_tag?: string;
}

export interface MergeTagMapping {
  first_name?: string;
  last_name?: string;
  address?: string;
  address_line_2?: string;
  city?: string;
  state?: string;
  zip?: string;
  custom_fields?: MergeTagCustomField[];
}

/** How the people in the imported file agreed to hear from you. */
export type ContactListConsentSource =
  | "donation_form"
  | "petition"
  | "signup_form"
  | "event"
  | "purchased"
  | "rented"
  | "other";

/**
 * `audience` (the default) makes a list you can send to. `do_not_contact`
 * makes the phones an opt-out list and the emails unsubscribes (visible on
 * GET /email/suppressions).
 */
export type ContactListImportPurpose = "audience" | "do_not_contact";

export interface ImportContactListRequest {
  /** HTTPS URL of the CSV (public or presigned), at most 50 MB, served as text/csv, application/csv, or text/plain. */
  source_url: string;
  organization_id?: string;
  brand_id?: string;
  /** 1-255 characters. */
  list_name: string;
  purpose?: ContactListImportPurpose;
  /** CSV column that holds the phone number. Send this, `email_column`, or both; the two must differ. */
  phone_column?: string;
  /**
   * CSV column that holds the email address. There is no automatic
   * detection. Needs email enabled for the organization (403
   * ENTITLEMENT_REQUIRED otherwise).
   */
  email_column?: string;
  /** Omit it (or map nothing) and every non-phone column gets a merge tag automatically. Supply it and phones map only the columns you name, while emails map the named columns and also every remaining column by its default name. With `email_column`, custom field names must match `^[a-z][a-z0-9_]{0,63}$`. Unknown keys are refused with a 400 (unknown top-level fields in the request are ignored). */
  merge_tags?: MergeTagMapping;
  /**
   * Optional. How the people on the list agreed to hear from you. Allowed
   * only when `purpose` is `audience` and `email_column` is set; refused
   * with a 400 otherwise. Omit it and no consent record is stored. Unknown
   * keys inside it are refused.
   */
  consent?: {
    source: ContactListConsentSource;
    /** Up to 1000 characters. */
    note?: string;
  };
  /** Scope the emails to one sending domain. Null or omitted: the whole organization. */
  email_domain_id?: string | null;
  /** Optional, default false. True marks the emails as purchased or rented; the list is sent more gradually (warms up on half steps). */
  acquired?: boolean;
  /** `audience` imports only. Up to 20 manual tag ids put on every imported phone and email (400 `TAG_NOT_MANUAL` for an activity tag). */
  tag_ids?: string[];
  /** `audience` imports only. Up to 20 tag names put on every imported contact; missing ones are created. */
  tag_names?: string[];
  /**
   * `audience` imports only. A header of the file whose cells hold tag names
   * separated by commas, semicolons, or pipes; new tags are created. A column
   * that would create more than 100 new tags fails the import
   * (`import.status` `failed` and `import.error.code`
   * `TAG_COLUMN_TOO_MANY_TAGS` on `getContactList`).
   */
  tags_column?: string;
  /**
   * Default false. True enters the contacts the import newly tags into the
   * live triggers of those tags (`Tag.live_triggers`), which MESSAGES them.
   */
  fire_triggers?: boolean;
}

/** An email side queued with the list. Poll GET /contact-lists/{list_id} and read `email.status`. */
export interface ContactListEmailImport {
  id?: string;
  status?: "queued";
  [key: string]: unknown;
}

interface ContactListImportResultBase {
  name?: string;
  status?: "processing";
  /** Null when the row count is not known yet. */
  total_rows?: number | null;
  channels?: ContactListChannel[];
  [key: string]: unknown;
}

/**
 * 202 Accepted for an `audience` import. Poll GET /contact-lists/{list_id}
 * for the phone side and `email.status` of the same response for the
 * email side. An email-only list belongs to the whole organization, with no
 * brand.
 */
export interface AudienceContactListImportResult extends ContactListImportResultBase {
  purpose: "audience";
  list_id: string;
  imported_via_api?: boolean;
  /** Echoes the request's `fire_triggers` (false when omitted). */
  fire_triggers?: boolean;
  /** Present when the file had an email column. */
  email_import?: ContactListEmailImport;
}

/**
 * 202 Accepted for a `do_not_contact` import. No list id comes back: phones
 * become an opt-out list and emails become unsubscribes.
 */
export interface DoNotContactImportResult extends ContactListImportResultBase {
  purpose: "do_not_contact";
}

export type ContactListImportResult = AudienceContactListImportResult | DoNotContactImportResult;

/**
 * 202 Accepted (queued or already running), or 200 when nothing was left to
 * analyze (`analysis.status` `complete`, `cost_cents` 0). Poll
 * GET /contact-lists/{id} or subscribe to the `contact_list.analyzed` webhook.
 */
export interface ContactListAnalysisResult {
  list_id?: string;
  analysis?: {
    status?: "processing" | "complete";
    numbers_queued?: number;
    estimated_completion_seconds?: number;
    [key: string]: unknown;
  };
  /** Charged to the list's organization by this call; 0 when nothing was queued. */
  cost_cents?: number;
  [key: string]: unknown;
}

/**
 * 200 OK for DELETE /contact-lists/{id}. Removes the list's phone numbers
 * and its emails. A list referenced by any project
 * cannot be deleted; the API returns 409 CONTACT_LIST_IN_USE with
 * `details.projects` listing the referencing projects ({ id, name, status }).
 */
export interface DeleteContactListResult {
  list_id?: string;
  name?: string;
  deleted?: boolean;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Tags
//
// A tag labels a contact (a phone number or an email address) inside one
// organization. A tagged contact is only ever sent to through a list row the
// sender can use, so a tag narrows or widens who a send reaches but never
// bypasses list consent.
// ---------------------------------------------------------------------------

/** `manual` tags have members you add and remove; `activity` tags apply by themselves while true. */
export type TagKind = "manual" | "activity";

export type TagActivityEvent = "donated" | "clicked" | "responded" | "sent";

export interface Tag {
  id: string;
  /** 1-64 characters, unique per organization ignoring case. */
  name: string;
  kind: TagKind;
  /** Null for a manual tag. */
  activity_event: TagActivityEvent | null;
  /** Activity tags only: the window in days (1-365), or null for "ever". */
  within_days: number | null;
  /** Manual tags: members, capped at 10000 (see `member_count_capped`). Null for an activity tag, which is evaluated when a send compiles. */
  member_count: number | null;
  /** True when the tag has more than 10000 members and `member_count` shows the cap. */
  member_count_capped: boolean;
  /**
   * The started triggered projects (`text`) and email campaigns (`email`)
   * listening for this tag; empty when none. Tagging contacts into a tag with
   * live triggers enters them into those sends unless `fire_triggers` is false.
   */
  live_triggers: TagLiveTrigger[];
  organization_id: string;
  created_at: string;
  [key: string]: unknown;
}

export interface TagLiveTrigger {
  /** A project id (`text`) or an email campaign id (`email`). */
  id: string;
  name: string;
  channel: "text" | "email";
}

export interface ListTagsQuery {
  /** The key's own organization when omitted; another one it reaches otherwise. */
  organization_id?: string;
}

export interface CreateManualTagRequest {
  /** 1-64 characters. 409 `TAG_NAME_TAKEN` when the organization already has it (ignoring case). */
  name: string;
  organization_id?: string;
}

/** Returns the existing tag (200, not 201) when the same event and window already exist. */
export interface CreateActivityTagRequest {
  activity_event: TagActivityEvent;
  /** 1-365 days; null or omitted means ever. */
  within_days?: number | null;
  organization_id?: string;
}

export type CreateTagRequest = CreateManualTagRequest | CreateActivityTagRequest;

export interface RenameTagRequest {
  /** 1-64 characters. Manual tags only (400 `TAG_NOT_MANUAL`). */
  name: string;
}

/**
 * Exactly one source. `identifiers`: 1-10000 US phone numbers in any common
 * format or email addresses. `contact_list_id`: every active phone and
 * subscribed address on that list (404 `LIST_NOT_FOUND`).
 */
export type TagContactsRequest = { identifiers: string[] } | { contact_list_id: string };

/**
 * Adding also says whether newly tagged contacts enter the tag's live
 * triggers (`Tag.live_triggers`), which MESSAGES them. Defaults: true for
 * `identifiers`, false for `contact_list_id`. Contacts that already carried
 * the tag never fire. Removing refuses the field (400).
 */
export type AddTagContactsRequest = TagContactsRequest & { fire_triggers?: boolean };

/**
 * 202 Accepted for a `contact_list_id` source: the list is tagged in the
 * background and no counts exist yet. There is no job status endpoint;
 * `job_id` is for correlation, and the outcome shows as the tag's
 * `member_count` on `listTags` once the job finishes.
 */
export interface TagContactsQueuedResult {
  queued: true;
  job_id: string;
  /** Adding only: the `fire_triggers` the job runs with. */
  fire_triggers?: boolean;
  [key: string]: unknown;
}

/** 200 for an `identifiers` source. */
export interface AddTagContactsCounts {
  queued?: undefined;
  added: number;
  /** Identifiers that are neither a valid US phone number nor an email address. */
  invalid: number;
  /** Present only when the tag has live triggers: how many contacts this call entered into them. */
  triggers?: { entered: number };
  [key: string]: unknown;
}

/** Counts for `identifiers`, `TagContactsQueuedResult` for `contact_list_id`; narrow on `queued`. */
export type AddTagContactsResult = AddTagContactsCounts | TagContactsQueuedResult;

/**
 * A tag named instead of addressed by id. The name is matched ignoring case;
 * `organization_id` defaults to the key's own organization.
 */
export type UntagContactsByNameRequest = TagContactsRequest & {
  /** 1-64 characters, trimmed. */
  name: string;
  organization_id?: string;
};

/** `fire_triggers` as on `AddTagContactsRequest`. */
export type TagContactsByNameRequest = UntagContactsByNameRequest & { fire_triggers?: boolean };

/**
 * The tag is created immediately even when the tagging is queued; on a queued
 * result `tag.member_count` is the count before the job runs.
 */
export type TagContactsByNameResult = AddTagContactsResult & {
  tag: Tag;
  /** True only when this call created the tag: a misspelled name makes a new one. */
  created: boolean;
};

export type UntagContactsByNameResult = RemoveTagContactsResult & { tag: Tag };

/** 200 for an `identifiers` source. */
export interface RemoveTagContactsCounts {
  queued?: undefined;
  removed: number;
  /** Valid identifiers that did not carry the tag. */
  not_tagged: number;
  invalid: number;
  [key: string]: unknown;
}

/** Counts for `identifiers`, `TagContactsQueuedResult` for `contact_list_id`; narrow on `queued`. */
export type RemoveTagContactsResult = RemoveTagContactsCounts | TagContactsQueuedResult;

export interface DeleteTagResult {
  id: string;
  deleted: true;
  [key: string]: unknown;
}

/** A send named in a `TAG_IN_USE` error. */
export interface TagInUseSend {
  id: string;
  name: string;
  status: string;
}

/**
 * `error.body.details` of a 409 `TAG_IN_USE` from `deleteTag`: the scheduled,
 * compiling, active, sending, or paused sends that use the tag (up to 10 of
 * each). Drafts and finished sends never block a delete; the tag is removed
 * from them.
 */
export interface TagInUseDetails {
  projects: TagInUseSend[];
  emailCampaigns: TagInUseSend[];
}

/** A tag as a project read names it. */
export interface ProjectTagRef {
  id: string;
  name: string;
}

/**
 * Tag fields shared by project and email campaign writes. Each is up to 50
 * tag ids of the send's organization. A tag cannot be in both `tag_ids` and
 * `suppression_tag_ids`, nor in both `require_tag_ids` and
 * `suppression_tag_ids` (400). Triggered projects refuse all three.
 */
export interface SendTagFields {
  /**
   * Send to contacts carrying ANY of these tags, in union with the lists.
   * A tagged contact is still only reached through a list row the sender can
   * use: a phone on a live list scoped to the project's sender (or unscoped),
   * an address subscribed on a list the sending domain can use.
   */
  tag_ids?: string[];
  /** Keep only recipients carrying ALL of these tags. */
  require_tag_ids?: string[];
  /** Leave out recipients carrying any of these tags for this send. Opt-outs and unsubscribes always apply on top. */
  suppression_tag_ids?: string[];
}

/**
 * A day a project or email campaign does not send on. Holidays:
 * `new_years_day`, `mlk_day`, `presidents_day`, `memorial_day`, `juneteenth`,
 * `independence_day`, `labor_day`, `columbus_day`, `veterans_day`,
 * `thanksgiving`, `christmas_eve`, `christmas_day`, `new_years_eve`. Busy days:
 * `black_friday`, `cyber_monday`, `day_before_thanksgiving`,
 * `super_bowl_sunday`. Other days: `easter_sunday`, `mothers_day`,
 * `fathers_day`, `halloween`. Election Day is never on the list; only the
 * actual date is skipped, not an observed weekday.
 */
export type SkipDay =
  | "new_years_day"
  | "easter_sunday"
  | "memorial_day"
  | "independence_day"
  | "labor_day"
  | "thanksgiving"
  | "christmas_eve"
  | "christmas_day"
  | "new_years_eve"
  | "mlk_day"
  | "presidents_day"
  | "juneteenth"
  | "columbus_day"
  | "veterans_day"
  | "black_friday"
  | "cyber_monday"
  | "day_before_thanksgiving"
  | "super_bowl_sunday"
  | "mothers_day"
  | "fathers_day"
  | "halloween";

/**
 * Skipped days on a write. `[]` (the default) is off; an unknown key is a 400
 * naming it. Nothing from the project or campaign sends on those dates: what
 * is due goes on the next day that is not skipped. A text project decides the
 * day by the recipients' time zones; an email campaign by its `timezone`, and
 * a follow-up inherits the first email's days.
 */
export interface SkipDaysField {
  skip_days?: SkipDay[];
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

/** Media list item. Field names differ from the detail read: id (not media_id)
 * and org_id (not organization_id). */
export interface MediaFile {
  id?: string;
  name?: string;
  brand_id?: string | null;
  brand_name?: string | null;
  org_id?: string;
  org_name?: string;
  created_at?: string;
  /**
   * Permanent URL of the stored file. Populated only when `status` is `ready`,
   * and null while the file is still optimizing or after a failure. Stable for
   * the life of the file: a stored file is never re-processed or rewritten, so
   * this URL always returns the same bytes. Treat it as opaque - the filename
   * can differ from `name` (video is converted to .mp4).
   */
  url?: string | null;
  storage_key?: string | null;
  /** Size of the stored file. On rows that are not yet `ready`, this is the
   * size as submitted rather than the stored size. */
  file_size_bytes?: number;
  /** Inferred from the file extension; null when unknown. */
  content_type?: string | null;
  file_type?: MediaFileType;
  status?: MediaStatus;
  /** Why the file failed, in plain language. Null unless `status` is `failed`. */
  failure_reason?: string | null;
  uploaded_via_api?: boolean;
  [key: string]: unknown;
}

/**
 * What a media file is. `contact_card` (.vcf), `document` (.pdf) and `calendar`
 * (.ics) are stored exactly as uploaded, 600 KB or smaller, and are `mms` only.
 */
export type MediaFileType = "image" | "video" | "contact_card" | "document" | "calendar";

export type MediaStatus = "optimizing" | "ready" | "failed";

/**
 * Single-media read. Note the different field names from the list endpoint:
 * media_id (not id) and organization_id (not org_id).
 */
export interface MediaFileDetail {
  media_id?: string;
  organization_id?: string | null;
  brand_id?: string | null;
  name?: string;
  status?: MediaStatus;
  /** Why the file failed, in plain language. Null unless `status` is `failed`. */
  failure_reason?: string | null;
  /** Inferred from the file extension; null when unknown. */
  content_type?: string | null;
  file_type?: MediaFileType;
  /** 0 until the file has been fetched and measured. */
  file_size_bytes?: number;
  storage_key?: string | null;
  /**
   * Permanent URL of the stored file. Populated only when `status` is `ready`,
   * and null while the file is still optimizing or after a failure. Stable for
   * the life of the file: a stored file is never re-processed or rewritten, so
   * this URL always returns the same bytes. Treat it as opaque - the filename
   * can differ from `name` (video is converted to .mp4).
   */
  url?: string | null;
  uploaded_via_api?: boolean;
  created_at?: string;
  optimized_at?: string | null;
  [key: string]: unknown;
}

export interface ListMediaQuery {
  organization_id?: string;
  brand_id?: string;
}

/**
 * What the imported file is for. MMS attachments are brand-scoped; email
 * assets are organization-scoped, so `brand_id` must be omitted when usage is
 * 'email_asset'. Sending both is refused at the schema layer with a 400
 * VALIDATION_ERROR rather than the brand being ignored.
 */
export type MediaUsage = "mms" | "email_asset";

export interface ContactCardPhone {
  /** E.164, such as "+15551234567". */
  number: string;
  type: 'cell' | 'work' | 'home';
}

/** At least one of first_name, last_name or organization is required. */
export interface CreateContactCardRequest {
  first_name?: string;
  last_name?: string;
  organization?: string;
  title?: string;
  /** One to three numbers. */
  phones: ContactCardPhone[];
  email?: string;
  /** HTTPS URL. */
  url?: string;
  /** A ready image in the media library, added as a small square photo. */
  photo_media_id?: string;
  organization_id?: string;
  brand_id?: string;
}

export interface CreateCalendarInviteRequest {
  title: string;
  /** ISO 8601 with a UTC offset or Z. Stored as an exact instant. */
  starts_at: string;
  /** ISO 8601 with a UTC offset or Z; must be after starts_at. */
  ends_at: string;
  location?: string;
  /** HTTPS URL. */
  url?: string;
  description?: string;
  organization_id?: string;
  brand_id?: string;
}

export interface ImportMediaRequest {
  /**
   * HTTPS URL of the file to import: an image, a video, or a contact card
   * (.vcf), PDF (.pdf) or calendar invite (.ics). For those three the extension
   * in the URL decides the kind, and the file must be 600 KB or smaller.
   */
  source_url: string;
  organization_id?: string;
  brand_id?: string;
  name?: string;
  /** Defaults to 'mms'. Use 'email_asset' for images an email template references; contact cards, PDFs and calendar invites are 'mms' only. */
  usage?: MediaUsage;
}

/** 202 Accepted. Poll GET /media/{id} for readiness. */
export interface MediaImportResult {
  media_id?: string;
  status?: "optimizing";
  uploaded_via_api?: boolean;
  file_size_bytes?: number;
  name?: string;
  [key: string]: unknown;
}

/**
 * 200 OK for DELETE /media/{id}. A file referenced by any project cannot be
 * deleted; the API returns 409 MEDIA_IN_USE with `details.projects` listing
 * the referencing projects ({ id, name, status }).
 */
export interface DeleteMediaResult {
  media_id?: string;
  name?: string;
  deleted?: boolean;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export type ProjectChannel = "10dlc" | "toll-free" | "short-code";
export type ProjectProtocol = "sms" | "mms";
export type ProjectType = "broadcast" | "survey" | "triggered";
export type ProjectStatsStatusFilter =
  "draft" | "active" | "completed" | "paused" | "all";

export type TriggerDonationProvider = "winred" | "anedot";

export interface TriggerDonation {
  /** 1-20 connected WinRed or Anedot lists. */
  integrations: Array<{ provider: TriggerDonationProvider; id: string }>;
  /** Default `any`. `first_time` means no earlier gift on record for the organization. */
  donor?: "any" | "first_time" | "returning";
  /** Default `any`. */
  gift?: "any" | "one_time" | "recurring";
  /** Dollars, inclusive. */
  amount_min?: number | null;
  amount_max?: number | null;
  /** Case-insensitive exact match; empty means any. */
  page_names?: string[];
  source_codes?: string[];
}

export type TriggerEventName =
  | "text_link_click"
  | "text_reply"
  | "email_open"
  | "email_click"
  | "email_reply";

export interface TriggerEvent {
  event: TriggerEventName;
  /**
   * `any`, or the ids of the projects (`text_*` events) or email campaigns
   * (`email_*` events) to watch. `any` never includes another triggered item.
   */
  sources: "any" | { ids: string[] };
  /** `email_click` only. */
  link_url?: string;
}

export interface TriggerTag {
  /**
   * 1-20 distinct manual tag ids of the organization. A tagged phone number
   * enters a triggered project, a tagged email address a triggered campaign.
   * Re-tagging a contact that already carries the tag never fires. Cannot be
   * changed once the project or campaign has started.
   */
  tag_ids: string[];
}

/**
 * `immediate` (the default): `delay_minutes` after the trigger fires.
 * `next_day`: the calendar day after it fired, at the project's
 * `sequence_send_time` in its `scheduled_timezone` (a campaign's `timezone`);
 * `delay_minutes` must be 0.
 */
export type TriggerStart = "immediate" | "next_day";

interface TriggerBase {
  /** Default `immediate`. */
  start?: TriggerStart;
  /** 0-43200. Default 0. Must be 0 when `start` is `next_day`. */
  delay_minutes?: number;
}

/**
 * When a triggered project or email campaign adds a recipient. Same shape for
 * text and email. `api` recipients arrive through `addProjectRecipient` /
 * `addEmailCampaignRecipient` or the inbound hook URL. A phone number or an
 * email address is sent a triggered project or campaign at most once.
 */
export type Trigger =
  | (TriggerBase & { source: "api" })
  | (TriggerBase & { source: "donation"; donation: TriggerDonation })
  | (TriggerBase & { source: "event"; event: TriggerEvent })
  | (TriggerBase & { source: "tag"; tag: TriggerTag });

/**
 * Who a tag trigger's first start sends to. `current_and_new`: everyone
 * carrying the tag now (entered in the background) plus everyone tagged from
 * now on. `new_only`: only contacts tagged from now on. Required for a tag
 * trigger's first start; refused (400) for anything else.
 */
export type TriggerAudience = "current_and_new" | "new_only";

/** Body for POST /projects/{id}/recipients. */
export interface AddProjectRecipientRequest {
  /** +1 E.164. */
  phone_number: string;
  /** Up to 50 keys, scalar values, each stored as a string up to 1024 chars. Merge tags in the message. */
  fields?: Record<string, string | number | boolean>;
  /** Up to 128 chars: your id for the event, so a retry of the same event is a no-op. */
  occurrence_id?: string;
}

/** Body for POST /email/campaigns/{id}/recipients. */
export interface AddEmailCampaignRecipientRequest {
  email: string;
  fields?: Record<string, string | number | boolean>;
  occurrence_id?: string;
}

/**
 * 202 `queued` (`send_at` is when it will send) or 200 `already_entered`:
 * `reason` `duplicate` for a repeated `occurrence_id`, `already_entered` for
 * a person this item has already been sent (each person gets it at most
 * once). A paused item answers 409 `CONFLICT`, an opted-out number 409
 * `CONTACT_OPTED_OUT`.
 */
export type AddRecipientResponse =
  | { status: "queued"; send_at: string }
  | { status: "already_entered"; reason: "duplicate" | "already_entered" };

/** 201 Created. The URL is shown only in this response; a new one replaces the old. */
export interface TriggerHookResponse {
  /** The hook with the secret in its path, for tools that can only be given a URL. */
  hook_url: string;
  /** The same hook with no secret in it; send `secret` in an `X-Hook-Secret` header. */
  endpoint_url: string;
  /** The hook secret. Shown only in this response. */
  secret: string;
}

/** Body for POST /projects/{id}/start. */
export interface StartProjectRequest {
  /** Required for a tag trigger's first start; refused (400) for any other project. */
  audience?: TriggerAudience;
}

/** Result of POST /projects/{id}/start. */
export interface StartProjectResult {
  project_id: string;
  status: "active";
  type: "triggered";
  /** Advisory send-check warnings; empty when there is nothing to say. Never blocks the start. */
  warnings: SendCheckWarning[];
}

/** Result of POST /projects/{id}/end. Final. */
export interface EndProjectResult {
  project_id: string;
  status: "completed";
  type: ProjectType;
}

/** List item returned by GET /projects. */
export interface Project extends SkipDaysField {
  id?: string;
  name?: string;
  type?: ProjectType;
  status?: string;
  channel?: string;
  campaign_id?: string | null;
  campaign_name?: string | null;
  brand_id?: string | null;
  brand_name?: string | null;
  toll_free_verification_id?: string | null;
  contact_list_ids?: string[];
  tag_ids?: string[];
  require_tag_ids?: string[];
  suppression_tag_ids?: string[];
  /** The `tag_ids` tags with their names. */
  source_tags?: ProjectTagRef[];
  /** The `require_tag_ids` tags with their names. */
  required_tags?: ProjectTagRef[];
  /** The `suppression_tag_ids` tags with their names. */
  suppression_tags?: ProjectTagRef[];
  org_id?: string;
  org_name?: string;
  /**
   * The message body. For a survey, the text of its first (intro) question;
   * an empty string for a survey draft with no questions yet. SMS text is
   * normalized for GSM encoding when saved (curly quotes, long dashes and
   * non-breaking spaces become plain ones), so it can differ from the text
   * sent; MMS text is stored unchanged.
   */
  message_text?: string;
  created_at?: string;
  [key: string]: unknown;
}

export type SurveyQuestionType =
  "intro" | "multiple_choice" | "open_ended" | "outro";

export interface SurveyQuestionOption {
  value?: number;
  label?: string;
  next_sequence?: number | null;
  [key: string]: unknown;
}

/** A survey question as `getProject` returns it: media by URL, unset branches null. */
export interface SurveyQuestion {
  id?: string;
  sequence?: number;
  question_type?: SurveyQuestionType;
  question_text?: string;
  message_type?: ProjectProtocol;
  media_urls?: string[];
  response_options?: SurveyQuestionOption[] | null;
  no_match_sequence?: number | null;
  is_required?: boolean;
  [key: string]: unknown;
}

/**
 * Full project object returned by GET /projects/{id} and PATCH /projects/{id}.
 * Note: project_id (not id) and organization_id (not org_id).
 */
export interface ProjectDetail extends SkipDaysField {
  project_id?: string;
  organization_id?: string;
  channel?: string;
  brand_id?: string | null;
  campaign_id?: string | null;
  toll_free_verification_id?: string | null;
  phone_number_ids?: string[];
  name?: string;
  status?: string;
  type?: ProjectType;
  protocol?: string;
  /** For a survey, the text of its first (intro) question; empty for a draft with no questions. */
  message_text?: string;
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
  /** Send to contacts carrying ANY of these tags, in union with `contact_list_ids`. */
  tag_ids?: string[];
  /** Recipients must carry ALL of these tags. */
  require_tag_ids?: string[];
  /** Recipients carrying any of these tags are left out. */
  suppression_tag_ids?: string[];
  /** Always an empty array in the current API version; see media_urls. */
  media_ids?: string[];
  media_urls?: string[];
  link_tracking_enabled?: boolean;
  /** The project's tracked links in tag order (empty when none); the first repeats in the three single-link fields below. */
  link_tracking_links?: TrackedLink[];
  /** Alias for the first entry of `link_tracking_links`. */
  link_tracking_destination_url?: string | null;
  link_tracking_domain_id?: string | null;
  /** Alias for the first entry of `link_tracking_links` (its first `param_fields` entry). */
  link_tracking_param_field?: string | null;
  /**
   * Alias for the first entry of `link_tracking_links`. Set only when its
   * destination is a whole-URL placeholder ("https://{custom_url}"): where
   * recipients whose field was empty or not a valid URL were sent.
   */
  link_tracking_fallback_url?: string | null;
  /**
   * Whether the "STOP=END" opt-out footer is appended to outbound messages.
   * Broadcast only; surveys never carry the footer.
   */
  opt_out_footer_enabled?: boolean;
  ai_survey_analysis_enabled?: boolean;
  /** AI replies are written for approval. Always false on a survey or triggered project. */
  ai_responses_enabled?: boolean;
  /** Autopilot: AI replies are sent without approval. */
  ai_auto_send?: boolean;
  ai_reply_limit?: number | null;
  /** The first AI reply in a conversation says it is from an automated assistant. */
  ai_disclosure_enabled?: boolean;
  goal?: string | null;
  additional_context?: string | null;
  /** The versions of an A/B test, in order; empty when the project has one message. */
  variants?: ProjectVariant[];
  total_recipients?: number;
  estimated_cost_cents?: number;
  scheduled_at?: string | null;
  scheduled_timezone?: string | null;
  /**
   * Why a paused project stopped; null when not paused. Known values:
   * `brand_daily_cap` (T-Mobile rejected messages over the daily cap;
   * `scheduleProject` resumes it: pass a morning `scheduled_at` inside the next
   * day's sending hours, or call without one to try T-Mobile again at the
   * reduced rate), `quiet_hours` (paused when
   * the sending window closes: 10 PM in the time zone of most recipients, or
   * 10 PM Pacific when no zone holds a majority; restart manually once the
   * window opens),
   * `carrier_block_rate`, `unregistered_campaign`,
   * `insufficient_funds_auto_recharge_failed`, `insufficient_funds_ancestor`,
   * `shared_phone_revoked`, `phone_released`, `organization_deleted`, and
   * `manual` or a short free-text reason (up to 100 characters) set by a user
   * who paused it. Other values may appear. Every auto-pause needs a manual
   * restart via `scheduleProject`.
   */
  pause_reason?: string | null;
  /** True when the platform paused the project itself, for example after T-Mobile rejected messages over the daily cap. */
  auto_paused?: boolean;
  /** Whether the project skips the reduced rate past the T-Mobile daily cap; set by the last schedule or resume call. */
  daily_cap_bypass?: boolean;
  created_via_api?: boolean;
  created_at?: string;
  updated_at?: string;
  /** Survey projects only; absent on broadcast projects. */
  questions?: SurveyQuestion[];
  /** The trigger of a triggered project, with `start` filled in; null otherwise. */
  trigger?: Trigger | null;
  /** Local time of day, "HH:MM": a next-day trigger start and follow-ups that wait days send at it in `scheduled_timezone`. */
  sequence_send_time?: string | null;
  /** The project's follow-ups, each step naming its media by URL; null when it has none. */
  follow_ups?: ProjectFollowUpsDetail | null;
  [key: string]: unknown;
}

export interface ListProjectsQuery {
  organization_id?: string;
  brand_id?: string;
  campaign_id?: string;
  type?: ProjectType;
}

/**
 * How long a follow-up waits after the previous message. Days: 1-365, sent
 * that many days later at the project's `sequence_send_time` in its
 * `scheduled_timezone`. Hours: 1-72, sent that many hours later. The
 * recipient's quiet hours (08:00 to 22:00 local) can only move a step later.
 */
export type ProjectFollowUpWait =
  | { unit: "days"; amount: number }
  | { unit: "hours"; amount: number };

export interface ProjectFollowUpStep {
  message_text: string;
  /** Up to 10 uploaded media ids; MMS projects only (400 otherwise). */
  media_ids?: string[];
  wait: ProjectFollowUpWait;
}

/**
 * Texts sent after the first message, each charged when it sends. A person
 * stops getting them when they reply (`stop_on_reply`), click a tracked link
 * (`stop_on_click`), or opt out (always); at least one of the two flags must
 * be true. A person whose first message failed to deliver gets none. Locked
 * once the project has started (409 `CONFLICT`); the time of day and time
 * zone can still change.
 */
export interface ProjectFollowUps {
  /** 1-9 steps, in order. */
  steps: ProjectFollowUpStep[];
  stop_on_reply: boolean;
  stop_on_click: boolean;
}

/** A follow-up step as GET /projects/{id} returns it: media by URL. */
export interface ProjectFollowUpStepDetail {
  message_text: string;
  media_urls: string[];
  wait: ProjectFollowUpWait;
}

export interface ProjectFollowUpsDetail {
  steps: ProjectFollowUpStepDetail[];
  stop_on_reply: boolean;
  stop_on_click: boolean;
}

/** One numbered answer option of a survey question, as sent on create and update. */
export interface SurveyQuestionOptionInput {
  /** The digit, 1-9, a recipient texts to pick this option. */
  value: number;
  /** 1-200 characters, used to match replies and in results. */
  label: string;
  /** A later question (1-32) to go to when this option is picked; omit to go to the next sequence. */
  next_sequence?: number;
}

/**
 * One survey question as sent on create and update. The questions of a survey
 * are numbered `sequence` 1..N with no gaps (2-32 of them), and sequence 1 is
 * the `intro`. A `multiple_choice` question takes 2-9 `response_options`; an
 * `open_ended` one takes none; an `outro` expects no reply. Every branch
 * (`next_sequence`, `no_match_sequence`) points to a later question. Unknown
 * keys are refused (400).
 */
export interface SurveyQuestionInput {
  sequence: number;
  question_type: SurveyQuestionType;
  /**
   * 1-1600 characters, at most 10 SMS parts (1,500 characters on an MMS
   * question). Merge tags and `{tracking_url}` work as in a message. Response
   * options are matched against replies, never appended to the text.
   */
  question_text: string;
  /** Defaults to sms. An mms question needs `media_ids`; an sms one refuses them. */
  message_type?: ProjectProtocol;
  /** Up to 10 uploaded media ids, mms questions only. */
  media_ids?: string[];
  response_options?: SurveyQuestionOptionInput[] | null;
  /** A later question to go to when a reply matches no option; questions with options only. */
  no_match_sequence?: number | null;
  /** Defaults to true. */
  is_required?: boolean;
}

/**
 * One tracked link of a text project. Its position in `link_tracking_links`
 * decides its tag: first `{tracking_url}`, second `{tracking_url_2}`, third
 * `{tracking_url_3}`.
 */
export interface TrackedLink {
  /**
   * Where this link redirects (max 2048 characters). Every `{field}`
   * placeholder in it must be one of `param_fields` and is replaced by the
   * recipient's URL-encoded value. May be exactly "https://{<field>}" to send
   * each recipient to the URL in that contact field; then `fallback_url` is
   * required and "phone" cannot be used that way.
   */
  destination_url: string;
  /**
   * Up to 10 unique per-recipient parameters: "phone" or a contact field name
   * (letters, digits, "_" and "-", up to 64 characters). A field with a
   * placeholder in `destination_url` is substituted there; the others are
   * appended as `&field=value` in list order after `short_id`. A recipient
   * with no value for a field gets it omitted. "phone" is sent without the
   * leading +.
   */
  param_fields?: string[];
  /** Redirect for a whole-URL destination whose contact field is empty or not a valid URL. Required then, rejected otherwise. */
  fallback_url?: string | null;
}

/** Link tracking as a create body takes it; an update takes the same fields and null clears. */
interface CreateLinkTrackingFields {
  link_tracking_enabled?: boolean;
  /**
   * Up to 3 tracked links per message (1 to 3 on create), in tag order: the
   * first answers `{tracking_url}`, the second `{tracking_url_2}`, the third
   * `{tracking_url_3}`. Each tag becomes that recipient's own short link to
   * that link's destination; repeating a tag repeats the same short link. A
   * tag with no link behind it is rejected when link tracking is enabled.
   * `link_tracking_domain_id` applies to every link. Cannot be sent together
   * with the three single-link fields below, which stay as aliases for the
   * first link.
   */
  link_tracking_links?: TrackedLink[];
  /**
   * Alias for the first entry of `link_tracking_links`. Where tracking links redirect. May embed the selected link parameter
   * anywhere via a placeholder named after it, e.g.
   * "https://test.com?utm_content=xyzd_{linkid}" redirects as
   * "...utm_content=xyzd_ABC123" (URL-encoded value; the parameter is then
   * not appended separately). A placeholder that is not one of the link's
   * parameters is rejected with a 400
   * (INVALID_LINK_PLACEHOLDER). Without a placeholder the parameter is
   * appended as its own query pair.
   *
   * May also be exactly "https://{<field>}", e.g.
   * "https://{custom_url}": each recipient's tracking link then redirects to
   * the URL stored in that contact field. In that mode
   * link_tracking_fallback_url is required, and "{phone}" is not allowed as
   * a whole URL.
   */
  link_tracking_destination_url?: string;
  link_tracking_domain_id?: string;
  /**
   * Alias for the first entry of `link_tracking_links`. Contact field carried
   * on tracking-link redirects. Use "phone", a contact
   * custom-field name, or omit for no param (default). Appended as a query
   * pair, or embedded in place of a matching {field} placeholder in the
   * destination URL.
   */
  link_tracking_param_field?: string;
  /**
   * Alias for the first entry of `link_tracking_links`. Redirect used when a
   * recipient's field value is empty or not a valid URL. Required when the destination is a
   * whole-URL placeholder; rejected with a 400 (INVALID_LINK_PLACEHOLDER)
   * otherwise.
   */
  link_tracking_fallback_url?: string;
}

interface UpdateLinkTrackingFields {
  link_tracking_enabled?: boolean;
  /** The list you send replaces the project's tracked links; see CreateProjectRequest. */
  link_tracking_links?: TrackedLink[];
  /** Alias for the first entry of `link_tracking_links`. Supports the {field} placeholder; see CreateProjectRequest. */
  link_tracking_destination_url?: string | null;
  link_tracking_domain_id?: string | null;
  /** "phone", a custom-field name, or null for none. */
  link_tracking_param_field?: string | null;
  /**
   * Required when link_tracking_destination_url is a whole-URL placeholder
   * ("https://{custom_url}"); see CreateProjectRequest.
   */
  link_tracking_fallback_url?: string | null;
}

/**
 * The API validates each project type's body strictly (400 on an unknown
 * field), so a survey body cannot carry a message's fields and a message
 * body cannot carry a survey's. `never` turns that 400 into a compile error.
 */
interface NoSurveyFields {
  questions?: never;
  ai_survey_analysis_enabled?: never;
}

interface NoMessageFields {
  variants?: never;
  ai_responses_enabled?: never;
  ai_auto_send?: never;
  ai_reply_limit?: never;
  ai_disclosure_enabled?: never;
  goal?: never;
  additional_context?: never;
  protocol?: never;
  message_text?: never;
  media_ids?: never;
  opt_out_footer_enabled?: never;
  follow_ups?: never;
  trigger?: never;
  brand_id?: never;
  toll_free_verification_id?: never;
  scheduled_timezone?: never;
  sequence_send_time?: never;
}

interface CreateProjectCommon extends CreateLinkTrackingFields, NoSurveyFields, SkipDaysField {
  organization_id: string;
  /** Messaging channel. Defaults to 10dlc. */
  channel?: ProjectChannel;
  /** Required when channel=10dlc; omit when channel=toll-free or short-code. */
  brand_id?: string;
  /** Required when channel=10dlc; omit when channel=toll-free or short-code. */
  campaign_id?: string;
  /**
   * Required when channel=toll-free; omit when channel=10dlc. Must match the
   * verification behind the chosen phone_number_ids.
   */
  toll_free_verification_id?: string;
  /**
   * Sending phone number IDs (1-49). At least one of phone_number_ids or
   * phone_number_id is required. New conversations are spread randomly
   * across the numbers; each recipient is then pinned to one number.
   */
  phone_number_ids?: string[];
  /**
   * @deprecated Use phone_number_ids. A single id is accepted and treated as
   * a one-element phone_number_ids.
   */
  phone_number_id?: string;
  name: string;
  media_ids?: string[];
  /**
   * Whether the "STOP=END" opt-out footer is appended to every outbound
   * message. Defaults to true.
   */
  opt_out_footer_enabled?: boolean;
  follow_ups?: ProjectFollowUps;
  /**
   * The project's time zone. Required when a follow-up waits days or a
   * triggered project's trigger starts `next_day` (400 naming it). A
   * broadcast takes it at create only for follow-ups that wait days (its own
   * send time is chosen by `scheduleProject`).
   */
  scheduled_timezone?: ScheduleTimezone;
  /** Local time of day, "HH:MM". Required beside `scheduled_timezone` in the same cases. */
  sequence_send_time?: string;
}

interface CreateProjectBase extends CreateProjectCommon {
  protocol: ProjectProtocol;
  message_text: string;
}

/** A broadcast sends one message (`protocol` and `message_text`) or an A/B test (`variants`). */
type BroadcastMessageFields =
  | { protocol: ProjectProtocol; message_text: string; variants?: ProjectVariantInput[] | null }
  | {
      /** 2 to 5 versions. The first is also the project's message. */
      variants: ProjectVariantInput[];
      protocol?: ProjectProtocol;
      message_text?: string;
    };

export type CreateListProjectRequest = CreateListProjectFields & BroadcastMessageFields;

/** A broadcast (the default type) to contact lists, tags, or both. */
interface CreateListProjectFields extends CreateProjectCommon, SendTagFields, ProjectAiFields {
  type?: "broadcast";
  /**
   * Contact list IDs to send to. Optional: a project with neither a list nor
   * a `tag_ids` entry is created in draft status, and it cannot be tested or
   * scheduled until one is attached via PATCH /projects/{id}. An explicitly
   * empty array is rejected.
   */
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
}

/**
 * A triggered project has no contact list: recipients arrive when `trigger`
 * fires. `contact_list_ids` and `suppression_list_ids` are not accepted.
 * Test with `testProject`, then start with `startProject`. Each phone number
 * is sent it at most once.
 */
export interface CreateTriggeredProjectRequest extends CreateProjectBase {
  type: "triggered";
  trigger: Trigger;
}

/**
 * A survey sends `questions` in place of a message: only recipients who reply
 * move on to later questions. It takes lists and tags like a broadcast, never
 * follow-ups, and never carries the opt-out footer. `campaign_id` is required
 * on every channel (a survey has no toll-free registration path), and there is
 * no `brand_id`: the campaign names the brand. With neither a list nor a
 * `tag_ids` entry it is created as a draft.
 */
export interface CreateSurveyProjectRequest
  extends CreateLinkTrackingFields, SendTagFields, SkipDaysField, NoMessageFields {
  type: "survey";
  organization_id: string;
  campaign_id: string;
  name: string;
  /** Defaults to 10dlc. */
  channel?: ProjectChannel;
  /** 1-49 sending numbers; at least one of phone_number_ids or phone_number_id is required. */
  phone_number_ids?: string[];
  /** @deprecated Use phone_number_ids. */
  phone_number_id?: string;
  /** Omit rather than send an empty array. */
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
  /** 2-32 questions, the first an `intro`. */
  questions: SurveyQuestionInput[];
  /** Replies no option matches are classified by AI, billed per analyzed reply. Defaults to false. */
  ai_survey_analysis_enabled?: boolean;
}

export type CreateProjectRequest =
  | CreateListProjectRequest
  | CreateSurveyProjectRequest
  | CreateTriggeredProjectRequest;

/** 201 Created. */
export interface CreateProjectResult {
  project_id?: string;
  name?: string;
  type?: ProjectType;
  status?: string;
  channel?: string;
  created_via_api?: boolean;
  /** Survey projects only. */
  question_count?: number;
  estimated_cost_cents?: number;
  total_recipients?: number;
  /** Broadcast reports has_message; surveys report has_questions. */
  completeness?: {
    has_list?: boolean;
    has_message?: boolean;
    has_questions?: boolean;
    has_phone_number?: boolean;
    ready_to_test?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** PATCH body for a broadcast or triggered project. */
export interface UpdateMessageProjectRequest
  extends SendTagFields, SkipDaysField, UpdateLinkTrackingFields, NoSurveyFields {
  /**
   * Editable while the project is draft, awaiting_test, ready, or paused.
   * Only organization_id and type are immutable.
   *
   * Sending any of channel, brand_id, campaign_id, or toll_free_verification_id
   * requires the full setup for the effective channel (the channel sent, else
   * the project's current one) plus phone_number_ids: 10dlc needs brand_id and
   * campaign_id (no toll_free_verification_id); toll-free needs
   * toll_free_verification_id (no brand_id or campaign_id); short-code takes
   * none of the three. Send new contact_list_ids, suppression_list_ids, and
   * media_ids in the same request when the old ones belong to the old brand
   * or registration (400 ASSET_OUT_OF_SCOPE). A suspended campaign returns
   * 409 CAMPAIGN_SUSPENDED and an expired one 409 CAMPAIGN_EXPIRED. Switching to toll-free or short-code clears the
   * brand and campaign.
   */
  channel?: ProjectChannel;
  /** Required with campaign_id when the effective channel is 10dlc; omit otherwise. */
  brand_id?: string;
  /** Required with brand_id when the effective channel is 10dlc; omit otherwise. */
  campaign_id?: string;
  /** Required when the effective channel is toll-free; omit otherwise. */
  toll_free_verification_id?: string;
  name?: string;
  message_text?: string;
  protocol?: ProjectProtocol;
  phone_number_ids?: string[];
  /** @deprecated Use phone_number_ids. */
  phone_number_id?: string;
  /**
   * `[]` is accepted only while the project keeps a `tag_ids` entry (or is a
   * draft). Changing any list or tag field is a content edit: the project
   * returns to `awaiting_test`.
   */
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
  media_ids?: string[];
  /** Whether the "STOP=END" opt-out footer is appended to outbound messages. */
  opt_out_footer_enabled?: boolean;
  /**
   * Broadcast only. Replaces every version (2 to 5); `null` goes back to one
   * message. A 409 once the project has started sending.
   */
  variants?: ProjectVariantInput[] | null;
  /** Broadcast only. An AI field left out keeps its value. */
  ai_responses_enabled?: boolean;
  /**
   * Broadcast only. A request with only `ai_auto_send` or `ai_reply_limit` is
   * applied in any status, without a new test.
   */
  ai_auto_send?: boolean;
  ai_reply_limit?: number | null;
  ai_disclosure_enabled?: boolean;
  goal?: string | null;
  additional_context?: string | null;
  /**
   * Triggered projects only. A tag trigger cannot be pointed at other tags
   * once the project has started (400).
   */
  trigger?: Trigger;
  /**
   * `null` clears them. Refused with a 409 `CONFLICT` when the value changes
   * after the project has started; sending the stored value back is a no-op.
   */
  follow_ups?: ProjectFollowUps | null;
  /**
   * Required in the same write as follow-ups that wait days or a `next_day`
   * trigger start. Changing it after start moves the next message of people
   * already waiting; nothing already sent is re-sent.
   */
  scheduled_timezone?: ScheduleTimezone;
  /** "HH:MM"; the same rules as `scheduled_timezone`. */
  sequence_send_time?: string;
}

/**
 * PATCH body for a survey. The channel and campaign are fixed once created.
 * Any edit returns the survey to `awaiting_test`.
 */
export interface UpdateSurveyProjectRequest
  extends SendTagFields, SkipDaysField, UpdateLinkTrackingFields, NoMessageFields {
  channel?: never;
  campaign_id?: never;
  name?: string;
  phone_number_ids?: string[];
  /** @deprecated Use phone_number_ids. */
  phone_number_id?: string;
  /** `[]` is accepted only while the survey keeps a `tag_ids` entry. */
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
  /** Replaces every question: send the whole set (2-32, the first an `intro`). */
  questions?: SurveyQuestionInput[];
  ai_survey_analysis_enabled?: boolean;
}

/**
 * A PATCH body carries no `type`, so the API picks the schema from the stored
 * project: a survey body to a broadcast is a 400 like any unknown field.
 */
export type UpdateProjectRequest = UpdateMessageProjectRequest | UpdateSurveyProjectRequest;

/** PATCH returns the full project object, same shape as GET /projects/{id}. */
export type UpdateProjectResult = ProjectDetail;

/** GET /projects/{id}/stats response. Counters are nested under metrics. */
export interface ProjectStats {
  project_id?: string;
  status?: string;
  as_of?: string;
  metrics?: {
    sent?: number;
    delivered?: number;
    undeliverable?: number;
    clicks_total?: number;
    clicks_unique?: number;
    replies?: number;
    opt_outs?: number;
    [key: string]: unknown;
  };
  /**
   * Test-send activity, tracked separately - `metrics` excludes it. Unlike
   * the cumulative production counters, these form a pipeline: `sent` holds
   * only tests still awaiting a delivery outcome and moves into `delivered`
   * or `failed` once the carrier reports back.
   */
  test?: {
    sent?: number;
    delivered?: number;
    failed?: number;
    replies?: number;
    clicks_total?: number;
    clicks_unique?: number;
    [key: string]: unknown;
  };
  /**
   * The project's cost split by product, one entry per product with
   * activity, outbound before inbound. Net of refunds; the entries sum to the
   * project's total cost.
   */
  cost_breakdown?: ProjectCostBreakdownEntry[];
  /**
   * What is typical for similar sends across the platform (same project type,
   * protocol and size band). Null unless the project is completed and enough
   * organizations have similar sends.
   */
  benchmark?: ProjectBenchmark | null;
  /** The report's "How people replied" counts. Null until a reply is labeled. */
  reply_topics?: ProjectReplyTopics | null;
  /** The tags the project sends to, requires, or suppresses. Null when it uses no tags. */
  tags?: ProjectStatsTags | null;
  /** The figures of each version of an A/B test, in order. Null when the project has one message. */
  variants?: ProjectVariantStats[] | null;
  [key: string]: unknown;
}

/** `ProjectStats.tags`: audience-wide figures and one row per tag. */
export interface ProjectStatsTags {
  /** False when the audience was compiled before these figures were recorded; the two counts below are then null. */
  recorded: boolean;
  /** People reached only through a recipient tag. Null when unrecorded or no recipient tags. */
  added_by_tags: number | null;
  /** People the required and suppression tags removed. Null when unrecorded. */
  narrowed_out: number | null;
  tags: Array<{
    id: string;
    name: string | null;
    role: 'recipients' | 'required' | 'suppression';
    in_audience: number | null;
    sent: number | null;
    delivered: number | null;
    failed: number | null;
    left_out: number | null;
  }>;
}

/** One row of GET /projects/{id}/recipients. */
export interface ProjectRecipient {
  conversation_id: string;
  message_id: string;
  phone_number: string;
  name: string | null;
  status: 'pending' | 'sent' | 'delivered' | 'failed';
  failure_reason: string | null;
  replied: boolean;
  clicked: boolean;
  sent_at: string | null;
  /** True when the person was reached through a recipient tag. */
  sent_via_tag: boolean;
  tags: Array<{ id: string; name: string | null; used_as: 'recipients' | 'required' | null }>;
}

/** Query for GET /projects/{id}/recipients. Unknown keys (including `offset`) are a 400. */
export interface ListProjectRecipientsQuery {
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
  status?: 'delivered' | 'sent' | 'failed';
  /** A phone prefix of 3 or more digits. */
  search?: string;
  tag_id?: string;
}

/** How this project compares with typical, in `ProjectStats.benchmark`. */
export type ProjectBenchmarkComparison = 'higher than' | 'about the same as' | 'lower than';

/**
 * Typical figures for similar sends. `delivery_rate` and `opt_out_rate` are
 * percentages (the typical figure); `response` and `click` compare this
 * project with typical, never a number.
 */
export interface ProjectBenchmark {
  delivery_rate: number;
  opt_out_rate: number;
  response: ProjectBenchmarkComparison | null;
  click: ProjectBenchmarkComparison | null;
}

/** Labeled replies in `ProjectStats.reply_topics`. */
export interface ProjectReplyTopics {
  labeled: number;
  reactions: Array<{
    key: string;
    label: string;
    leaning: 'support' | 'undecided' | 'oppose' | 'unclear';
    total: number;
  }>;
  issues: Array<{ key: string; label: string; total: number }>;
  issue_replies: number;
}

/** One advisory warning from GET /projects/{id}/send-check. Warnings never block a send. */
export interface SendCheckWarning {
  /** New codes may be added: show one you do not know as advice. */
  code:
    | 'public_shortener'
    | 'opt_out_missing'
    | 'brand_name_missing'
    | 'restricted_terms'
    | 'spam_styling'
    | 'unicode_characters'
    | 'link_domain_unhealthy'
    | 'link_domain_new'
    | 'list_not_analyzed'
    | (string & {});
  /** `high` usually costs delivery, `medium` is worth fixing, `low` is polish or cost. */
  severity?: 'high' | 'medium' | 'low';
  message: string;
  fix: string;
}

/** Shared by the send-check response and the schedule result. */
export interface SendCheck {
  warnings: SendCheckWarning[];
  /** A timing suggestion, or null when there is nothing to say. */
  send_time_hint: { message: string } | null;
}

/** Query for GET /projects/{id}/send-check. Both optional; unknown keys are refused. */
export interface GetProjectSendCheckQuery {
  /** ISO 8601 time with offset. Defaults to now. */
  at?: string;
  timezone?: ScheduleTimezone;
}

/** One product's share of a project's cost in `ProjectStats.cost_breakdown`. */
export interface ProjectCostBreakdownEntry {
  code:
    | 'sms_outbound'
    | 'mms_outbound'
    | 'rcs_outbound'
    | 'sms_inbound'
    | 'mms_inbound'
    | 'rcs_inbound';
  /** Messages billed; `null` when the billing record cannot state a count. */
  messages: number | null;
  /** Billed units: segments for SMS, messages for MMS (so MMS `messages` equals `segments`). */
  segments: number;
  /** Cost in USD. */
  cost: number;
  /**
   * The part of an outbound product's `messages`, `segments`, and `cost` that
   * is the automatic replies sent to STOP, START, and HELP. Included in the
   * entry's own figures, not added on top. `null` for inbound products, when
   * the product has no such replies, or when the billing record for an older
   * period cannot split them.
   */
  replies: { messages: number; segments: number; cost: number } | null;
}

/** One answer option of a survey question. */
export interface SurveyOptionResult {
  value: number;
  label: string;
  count: number;
  percentage: number;
}

/** Results for one survey question. */
export interface SurveyQuestionResult {
  question_id: string;
  sequence: number;
  question_text: string;
  question_type: string;
  total_responses: number;
  option_results: SurveyOptionResult[];
  /** Replies that matched no option (or all replies, for open-ended questions). */
  other_count: number;
  other_percentage: number;
}

/**
 * GET /projects/{id}/survey-results response: topline survey results. The
 * numbers match the survey results page in the dashboard.
 */
export interface ProjectSurveyResults {
  project_id: string;
  name: string;
  status: string;
  total_recipients: number;
  /**
   * Percentage of responding conversations that reached the final question.
   * Null for a survey past 12 months, whose results come from the archived snapshot.
   */
  completion_rate: number | null;
  dropoff_rate: number | null;
  /** Present when the survey is past 12 months: individual responses are kept 12 months. */
  data_notice?: string;
  /** When the archived snapshot behind these results was captured; present with `data_notice`. */
  snapshot_at?: string | null;
  /** One entry per question, ordered by sequence. */
  results: SurveyQuestionResult[];
}

/**
 * GET /projects/{id}/throughput response: how carrier limits will affect the
 * project. `recipients` and `carrier_coverage` are present only when
 * `carrier_metered` is true. A political brand with an AT&T rate on file
 * returns `carrier_metered: true`, `t_mobile: null` and a populated `att`. When coverage is low the per-carrier estimates
 * use the platform-wide carrier split. `will_pause` is always
 * false and `estimated_send_days` is always 1 (kept for compatibility). Results are cached up
 * to 60 seconds. A timed-out estimate throws a 503 `CARRIER_ESTIMATE_TIMEOUT`
 * error; retry later.
 */
export interface ProjectThroughput {
  project_id: string;
  carrier_metered: boolean;
  t_mobile: {
    /** Message parts per day; `used_today` and `remaining_today` are parts too. */
    daily_cap: number | null;
    /** Null (not 0) when usage is temporarily unavailable. */
    used_today: number | null;
    /** Null when `used_today` is null. */
    remaining_today: number | null;
    estimated_recipients: number;
    /** Always false: a project no longer pauses on the cap arithmetic, only on a carrier rejection. Kept for compatibility. */
    will_pause: boolean;
    /** Always 1. Kept for compatibility. */
    estimated_send_days: number;
  } | null;
  att: {
    /** The campaign's AT&T limit in message parts per minute for this project's protocol. */
    tpm: number;
    estimated_recipients: number;
    /** Minutes AT&T needs at `tpm` to deliver what the campaign already has waiting plus this project's AT&T recipients, accounting for the number of parts in the project's text. In practice AT&T recipients usually receive the message within about an hour of sending. */
    estimated_minutes: number;
  } | null;
  recipients?: number;
  /** Share of recipients whose carrier is known, 0 to 1. */
  carrier_coverage?: number;
}

export interface ProjectStatsRow {
  id?: string;
  name?: string;
  status?: string;
  protocol?: string;
  type?: ProjectType;
  channel?: string;
  organization_id?: string;
  brand_id?: string | null;
  campaign_id?: string | null;
  total_recipients?: number;
  messages_sent?: number;
  messages_delivered?: number;
  messages_failed?: number;
  messages_opted_out?: number;
  replies_received?: number;
  survey_responses_count?: number;
  survey_completion_count?: number;
  /** Numeric string in dollars, e.g. "87.1926". */
  actual_cost?: string;
  total_url_clicks?: number;
  unique_url_clicks?: number;
  url_share_count?: number;
  created_at?: string;
  completed_at?: string | null;
  updated_at?: string;
  organization_name?: string;
  brand_name?: string | null;
  campaign_name?: string | null;
  [key: string]: unknown;
}

export interface AllProjectStats {
  projects?: ProjectStatsRow[];
  summary?: {
    totalProjects?: number;
    organizationCount?: number;
    brandCount?: number;
    campaignCount?: number;
    statusBreakdown?: Record<string, number>;
    messageStats?: Record<string, number>;
    dateRange?: {
      earliestProject?: string | null;
      latestProject?: string | null;
    };
    [key: string]: unknown;
  };
  pagination?: {
    limit?: number;
    offset?: number;
    totalCount?: number;
    hasMore?: boolean;
    [key: string]: unknown;
  };
  dateRange?: { startDate?: string; endDate?: string };
  [key: string]: unknown;
}

export interface GetAllProjectStatsQuery {
  /** Start date in YYYY-MM-DD format. Max 31-day range, no older than 90 days. */
  startDate: string;
  /** End date in YYYY-MM-DD format. */
  endDate: string;
  organizationId?: string;
  brandId?: string;
  campaignId?: string;
  status?: ProjectStatsStatusFilter;
  /** Number of projects to return (1-1000, default 100). */
  limit?: number;
  /** Number of projects to skip (default 0). */
  offset?: number;
}

export interface TestContact {
  /** US/Canada number in E.164 format, e.g. +15555550100. */
  phone: string;
  /**
   * Merge-tag values for this contact, keyed by tag name. When supplied, no contact is
   * sampled from the project's lists for this test send and every tag renders from these
   * values, using the normal fallback chain (inline fallback, then org default, then
   * standard default, then empty) for any tag not present here.
   */
  merge_values?: Record<string, string>;
}

export interface TestProjectRequest {
  /** 1 to 50 test recipients. */
  test_contacts: TestContact[];
}

/** 202 Accepted. */
export interface TestProjectResult {
  project_id?: string;
  status?: string;
  test_messages?: Array<{
    test_message_id?: string;
    /** Masked recipient number, e.g. +1555****100. */
    sent_to?: string;
    /**
     * A/B test only: one message per version was sent to this number, each
     * charged. `test_message_id` is the first of them.
     */
    test_messages?: Array<{ variant: string; message_id: string }>;
    [key: string]: unknown;
  }>;
  /**
   * Numbers in the request that were not sent to or charged because they have
   * opted out. Empty when there are none. When every number has opted out the
   * request is refused with 409 `CONTACT_OPTED_OUT` instead.
   */
  opted_out?: Array<{
    /** Masked recipient number, e.g. +1555****101. */
    phone: string;
    /** Why the number was refused, and whether texting START undoes it. */
    message: string;
  }>;
  [key: string]: unknown;
}

/** The six US IANA zones the schedule endpoint accepts; any other value is rejected with a 400. */
export type ScheduleTimezone =
  | "America/New_York"
  | "America/Chicago"
  | "America/Denver"
  | "America/Los_Angeles"
  | "America/Anchorage"
  | "Pacific/Honolulu";

export interface ScheduleProjectRequest {
  /**
   * ISO 8601 date-time including a timezone offset. May be now or in the
   * past - the project starts sending as soon as audience compilation
   * finishes (no minimum lead time).
   */
  scheduled_at: string;
  /** One of the six supported US IANA zones, for example "America/New_York". */
  scheduled_timezone: ScheduleTimezone;
  /**
   * Skip the reduced rate past the brand's T-Mobile daily cap and send
   * T-Mobile recipients at full speed.
   *
   * Only meaningful for brands that have a T-Mobile daily limit on file
   * (political brands have none today): past the cap, their T-Mobile
   * recipients otherwise send at a reduced rate (about 300 message parts per
   * minute per campaign, rising to about 3,000 once receipts look healthy).
   * Ignored for brands with no cap.
   *
   * A carrier rejection still pauses a bypassed project, and rejected messages
   * are still billed. Defaults to false (reduced rate). Holds until the next schedule or resume call rewrites it, so
   * send it on every schedule or resume call. Scheduling also resumes a paused
   * project.
   */
  daily_cap_bypass?: boolean;
}

export interface ScheduleProjectResult {
  project_id?: string;
  status?: string;
  scheduled_at?: string;
  scheduled_timezone?: string;
  /** The persisted bypass setting, so you can confirm what took effect. */
  daily_cap_bypass?: boolean;
  /** Triggered projects only: enrolled, not yet sent. */
  waiting_recipients?: number;
  /** Triggered projects only: reason to count, e.g. `{ "opted_out": 2, "not_delivered": 1 }`. */
  skipped_recipients?: Record<string, number>;
  /** Projects with follow-ups only: people who left them, by reason. */
  exited_recipients?: { replied?: number; clicked?: number; opted_out?: number; [key: string]: number | undefined };
  /** Advisory send-check warnings for the scheduled time; empty when there is nothing to say. Never blocks the schedule. */
  warnings?: SendCheckWarning[];
  /** Timing suggestion for the scheduled time, or null. */
  send_time_hint?: { message: string } | null;
  [key: string]: unknown;
}

export interface UnscheduleProjectResult {
  project_id?: string;
  status?: string;
  unscheduled_at?: string;
  [key: string]: unknown;
}

export interface PauseProjectRequest {
  /** Optional short reason (1-100 chars), returned as `pause_reason` on GET /projects/{id}. Defaults to `manual`. */
  reason?: string;
  [key: string]: unknown;
}

export interface PauseProjectResult {
  project_id?: string;
  /** Always `paused` on success. */
  status?: string;
  /** `manual`, the reason you sent, or the existing reason when the project was already paused. */
  pause_reason?: string | null;
  /** True only when the platform paused the project before this call. */
  auto_paused?: boolean;
  /** Kept from a paused `scheduled` project; null otherwise. */
  scheduled_at?: string | null;
  paused_at?: string;
  [key: string]: unknown;
}

/**
 * 201 Created for POST /projects/{id}/copy. The copy drops contact lists,
 * schedule, and stats, starts in draft status, and gets a versioned name
 * (X becomes X_v2).
 */
export interface CopyProjectResult {
  project_id?: string;
  name?: string;
  type?: ProjectType;
  status?: string;
  channel?: string;
  created_via_api?: boolean;
  estimated_cost_cents?: number;
  total_recipients?: number;
  completeness?: {
    has_list?: boolean;
    has_message?: boolean;
    has_phone_number?: boolean;
    ready_to_test?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Conversations
//
// A conversation is one thread between one of the organization's sending
// numbers and one contact, created by a project send. The API never creates a
// conversation; it replies inside an existing one, from the same number, on
// the same project. Lists and single reads only ever surface conversations
// that have at least one inbound message.
// ---------------------------------------------------------------------------

export type ConversationStatus = "active" | "inactive" | "opted_out";

export interface ConversationContact {
  phone_number?: string;
  [key: string]: unknown;
}

/** GET /conversations/{id} response. */
export interface Conversation {
  conversation_id?: string;
  project_id?: string;
  from?: string;
  to?: string;
  /**
   * 'active': can still receive a reply. 'inactive': no recent activity but
   * not opted out. 'opted_out': the contact replied STOP; replies to this
   * conversation are refused with 409 CONTACT_OPTED_OUT.
   */
  status?: ConversationStatus;
  opted_out?: boolean;
  is_test?: boolean;
  contact?: ConversationContact;
  inbound_messages?: number;
  outbound_messages?: number;
  first_message_at?: string | null;
  last_inbound_at?: string | null;
  last_outbound_at?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

export type MessageDirection = "inbound" | "outbound";

/** Item returned by GET /conversations/{id}/messages. */
export interface ConversationMessage {
  message_id?: string;
  direction?: MessageDirection;
  text?: string;
  media_urls?: string[];
  status?:
    | "unsent"
    | "queued"
    | "sending"
    | "sent"
    | "delivered"
    | "failed"
    | "received"
    | "on_hold";
  sent_at?: string | null;
  delivered_at?: string | null;
  /** Set only on inbound messages; always null on outbound. */
  received_at?: string | null;
  /**
   * Delivery error code on a failed outbound message, in the same display form the
   * message.failed webhook and CSV exports use (e.g. "300", "012"). Opaque string;
   * null when the message did not fail or the failure was not a delivery result.
   */
  error_code?: string | null;
  /**
   * The contact's mobile carrier: the recipient's on outbound messages, the sender's on
   * inbound ones. Exactly "AT&T", "Verizon", or "T-Mobile" for the national networks
   * (brands and subsidiaries are reported under the network they run on); any other
   * carrier is its own registered name, an opaque string. null when unknown, and on
   * inbound messages received before this field was introduced.
   */
  carrier?: string | null;
  [key: string]: unknown;
}

export interface ListConversationsQuery {
  project_id?: string;
  /**
   * RFC 3339 date-time or a YYYY-MM-DD date (read as midnight UTC). Filters on
   * last_inbound_at. Defaults to now minus 7 days on the API; more than 90
   * days back, or any other format, is a 400.
   */
  updated_since?: string;
  /** Defaults to false on the API. */
  include_test?: boolean;
  /** 1-200, default 50. */
  limit?: number;
  cursor?: string;
}

export interface ListConversationMessagesQuery {
  /** 1-200, default 50. */
  limit?: number;
  cursor?: string;
}

export interface ReplyToConversationRequest {
  /**
   * Default "". Up to 10 SMS parts (1,530 GSM-7 or 670 Unicode characters), or
   * 1,500 characters with media; longer text is a 400 naming the limit.
   * Normalized for GSM before sending (curly quotes etc.). Optional when
   * `media_ids` has an entry; at least one of non-blank `text` or one media id
   * is required.
   */
  text?: string;
  /**
   * At most one media library id (the ids `createProject` accepts; list them
   * with `listMedia`). Sends the reply as one flat-rate MMS. An unusable id
   * (other organization, not ready, or a different brand than the project's)
   * is a 400 `MEDIA_NOT_USABLE` and nothing is charged.
   */
  media_ids?: string[];
}

/** 202 Accepted for POST /conversations/{id}/messages. */
export interface ReplyToConversationResult {
  message_id?: string;
  conversation_id?: string;
  project_id?: string;
  from?: string;
  to?: string;
  text?: string;
  /** CDN URLs of the attached media; empty for an SMS reply. */
  media_urls?: string[];
  created_at?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Analytics and billing
// ---------------------------------------------------------------------------

/** Per-status message bucket in MessageStats.totals. */
export interface MessageStatusBucket {
  count?: number;
  totalCost?: number;
  [key: string]: unknown;
}

export interface MessageStats {
  /**
   * Keyed by delivery status (unsent, queued, sending, sent, delivered,
   * failed, received, on_hold). Only statuses present in the range appear.
   */
  totals?: Record<string, MessageStatusBucket>;
  summary?: {
    totalMessages?: number;
    statusBreakdown?: Record<string, number>;
    totalCost?: number;
    projectCount?: number;
    organizationCount?: number;
    [key: string]: unknown;
  };
  deliveryRates?: {
    totalMessages?: number;
    deliveredCount?: number;
    failedCount?: number;
    successfulCount?: number;
    /** Percentage 0-100. */
    deliveryRate?: number;
    failureRate?: number;
    successRate?: number;
    [key: string]: unknown;
  };
  /** One row per date + status combination, newest date first. */
  byDay?: Array<{
    date?: string;
    status?: string;
    count?: number;
    totalCost?: number;
    [key: string]: unknown;
  }>;
  dateRange?: { startDate?: string; endDate?: string };
  [key: string]: unknown;
}

export interface GetMessageStatsQuery {
  /** Start date in YYYY-MM-DD format. Max 31-day range, no older than 180 days. */
  startDate: string;
  /** End date in YYYY-MM-DD format. */
  endDate: string;
  organizationId?: string;
  brandId?: string;
  campaignId?: string;
}

export interface LedgerUsageLine {
  productCode?: string;
  eventType?: string;
  quantity?: number;
  /** Positive unit rate; direction lives on totalAmount. */
  unitPrice?: number;
  /** Signed amount in dollars; charges are negative. */
  totalAmount?: number;
  transactionCount?: number;
  [key: string]: unknown;
}

export interface LedgerOrganizationUsage {
  organizationId?: string;
  organizationName?: string;
  stripeCustomerId?: string | null;
  accountRep?: string | null;
  tier?: number | null;
  usage?: LedgerUsageLine[];
  /** Always empty on this endpoint. */
  payments?: unknown[];
  /** Always empty on this endpoint. */
  adjustments?: unknown[];
  totalUsageAmount?: number;
  /** Always 0 on this endpoint. */
  totalPaymentAmount?: number;
  [key: string]: unknown;
}

/** GET /ledger/usage response. Note: camelCase field names. */
export interface LedgerUsage {
  startDate?: string;
  endDate?: string;
  organizations?: LedgerOrganizationUsage[];
  totalUsageAmount?: number;
  totalPaymentAmount?: number;
  totalQuantity?: number;
  /** Total quantity per product code across all organizations. */
  serviceTotals?: Record<string, number>;
  [key: string]: unknown;
}

export interface LedgerInitiatorUsage {
  initiatingOrganizationId?: string;
  initiatingOrganizationName?: string | null;
  usage?: Array<LedgerUsageLine & { date?: string }>;
  totalAmount?: number;
  totalQuantity?: number;
  transactionCount?: number;
  [key: string]: unknown;
}

/** GET /ledger/usage/by-initiator response. Note: camelCase field names. */
export interface LedgerUsageByInitiator {
  startDate?: string;
  endDate?: string;
  /** Sorted by totalAmount descending. */
  initiators?: LedgerInitiatorUsage[];
  totalAmount?: number;
  totalQuantity?: number;
  totalTransactionCount?: number;
  [key: string]: unknown;
}

export interface GetLedgerUsageQuery {
  /** Start date in YYYY-MM-DD format. Max 31-day range, no older than 180 days. */
  startDate: string;
  /** End date in YYYY-MM-DD format. */
  endDate: string;
  organizationId?: string;
  brandId?: string;
  campaignId?: string;
}

export interface GetLedgerUsageByInitiatorQuery {
  /** Start date in YYYY-MM-DD format. Max 31-day range, no older than 180 days. */
  startDate: string;
  /** End date in YYYY-MM-DD format. */
  endDate: string;
  organizationId?: string;
}

// ---------------------------------------------------------------------------
// Email
//
// Write endpoints need the email entitlement on the organization and return
// 403 ENTITLEMENT_REQUIRED without it. Reads are open.
// ---------------------------------------------------------------------------

/** Keyset-paginated list envelope used by every email list endpoint. */
export interface CursorPage<T> {
  data: T[];
  has_more: boolean;
  /** Opaque; pass back as `cursor`. Null on the last page. Never parse it. */
  next_cursor: string | null;
}

export interface EmailPageQuery {
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

export interface EmailDnsRecord {
  type: "CNAME" | "TXT" | "MX";
  name: string;
  value: string | null;
  purpose?: string | null;
  [key: string]: unknown;
}

export interface EmailDomain {
  id: string;
  domain: string;
  status: "pending" | "active" | "failed";
  dns_records?: EmailDnsRecord[];
  verification?: Record<string, string | null>;
  error_message?: string | null;
  last_checked_at?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface ListEmailDomainsQuery extends EmailPageQuery {
  search?: string;
}

// ---------------------------------------------------------------------------
// Webhook endpoints (read-only; created and edited in the dashboard)
// ---------------------------------------------------------------------------

/** An outbound webhook endpoint of your organization. The signing secret is never returned. */
export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  /** False when you or the platform switched the endpoint off. */
  enabled: boolean;
  /** Event names the endpoint is subscribed to, for example "message.delivered". */
  event_types: string[];
  /** Start of the current unbroken run of failed deliveries (ISO 8601); null while healthy. */
  failing_since: string | null;
  /**
   * Why the platform switched the endpoint off. Currently only
   * "consecutive_failures" (failing for 3 days with no successful delivery).
   * Null otherwise, and cleared when the endpoint is re-enabled.
   */
  disabled_reason: 'consecutive_failures' | null;
  created_at: string;
  updated_at: string;
}

export interface ListWebhookEndpointsQuery {
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

/** Status of this address in Google's Gmail Verified Sender Program, submitted through Campaign Verify. Read-only. */
export interface GmailVerifiedSender {
  status:
    | "not_eligible"
    | "eligible"
    | "ready_to_submit"
    | "submitted"
    | "verified"
    | "suspended"
    | "rejected"
    | "expired";
  submitted_at: string | null;
  /** Set when status is verified, else null. */
  verified_at: string | null;
}

export interface EmailSenderIdentity {
  id: string;
  email_domain_id: string;
  from_address: string;
  from_local_part?: string;
  from_name?: string;
  reply_to?: string | null;
  status: "draft" | "active" | "paused";
  physical_address?: string | null;
  disclaimer?: string | null;
  disclaimer_required?: boolean;
  authorized_by_candidate?: boolean;
  gmail_verified_sender?: GmailVerifiedSender | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export type EmailSuppressionScope = "org" | "identity" | "domain";

export interface EmailSuppression {
  email: string;
  scope: EmailSuppressionScope;
  reason?: string | null;
  source?: string | null;
  sender_identity_id?: string | null;
  email_domain_id?: string | null;
  suppressed_at?: string;
  [key: string]: unknown;
}

export interface ListEmailSuppressionsQuery extends EmailPageQuery {
  scope?: EmailSuppressionScope;
}

export interface AddEmailSuppressionsRequest {
  scope: EmailSuppressionScope;
  /** 1-5000 addresses. */
  emails: string[];
  /** Why the addresses are suppressed. Defaults to 'manual'. Any other value is a 400. */
  reason?: 'manual' | 'unsubscribe';
  /** Required when scope is 'identity'. */
  sender_identity_id?: string;
  /** Required when scope is 'domain'. */
  email_domain_id?: string;
}

export interface RemoveEmailSuppressionsRequest {
  scope: EmailSuppressionScope;
  /** 1-5000 addresses. */
  emails: string[];
  sender_identity_id?: string;
  email_domain_id?: string;
}

export interface AddEmailSuppressionsResult {
  added: number;
  submitted: number;
  invalid: string[];
  [key: string]: unknown;
}

export interface RemoveEmailSuppressionsResult {
  removed: number;
  submitted: number;
  [key: string]: unknown;
}

export type EmailCampaignStatus =
  | "draft"
  | "awaiting_test"
  | "awaiting_approval"
  | "ready"
  | "scheduled"
  | "compiling"
  | "sending"
  | "paused"
  | "completed"
  | "deleted";

export interface EmailCampaignCounts {
  queued?: number;
  sent?: number;
  delivered?: number;
  bounced?: number;
  complained?: number;
  unsubscribed?: number;
  opened?: number;
  clicked?: number;
  /** Replies to a sequence email that came back through the platform. */
  replied?: number;
  failed?: number;
  [key: string]: unknown;
}

export type EmailCampaignApprovalStatus =
  "not_required" | "pending" | "approved" | "rejected";

/** A campaign with follow-ups reads `broadcast`; there is no `sequence` type. */
export type EmailCampaignType = "broadcast" | "triggered";

export interface EmailCampaign extends SkipDaysField {
  id: string;
  name: string;
  /** Fixed at creation. */
  type?: EmailCampaignType;
  /** The trigger of a triggered campaign; null otherwise. */
  trigger?: Trigger | null;
  status: EmailCampaignStatus;
  sender_identity_id: string;
  list_ids?: string[];
  suppression_list_ids?: string[];
  /** Subscribed addresses carrying ANY of these tags, in union with `list_ids`. */
  tag_ids?: string[];
  /** Recipients must carry ALL of these tags. */
  require_tag_ids?: string[];
  /** Recipients carrying any of these tags are left out. */
  suppression_tag_ids?: string[];
  refcode?: string | null;
  source_code?: string | null;
  scheduled_at?: string | null;
  timezone?: string | null;
  /**
   * The sequence this campaign belongs to: the first email's id, which points
   * at itself. `null` for a broadcast.
   */
  sequence_id?: string | null;
  /** 1 for the first email of a sequence, 2 and up for its follow-ups. `null` for a broadcast. */
  sequence_position?: number | null;
  /** Sequence emails only: a reply reaches the sender's reply address directly from that person, is also recorded by the platform, and ends that person's follow-ups. */
  stop_on_reply?: boolean;
  /** Sequence emails only: a click on a tracked link in any of its emails ends that person's follow-ups. */
  stop_on_click?: boolean;
  /** Triggered campaigns: the local time, "HH:MM", a `next_day` trigger start sends at in `timezone`. */
  sequence_send_time?: string | null;
  /** Every email of the sequence, with each step's wait; returned by `getEmailCampaign` only. */
  sequence?: EmailCampaignSequence | null;
  audience_count?: number | null;
  counts?: EmailCampaignCounts;
  /**
   * Why the campaign is paused. `api` is a pause made with `pauseEmailCampaign`;
   * `manual` is the dashboard; `provider_refused` waits for a person. Other
   * values are platform pauses that clear on their own once the cause does.
   */
  pause_reason?: string | null;
  /** When a planned resume will happen (set by `resumeEmailCampaign` with a future `resume_at`). `null` otherwise. */
  resume_at?: string | null;
  /** Tracking domain serving this campaign's `/e/*` URLs. `null` = the platform link host. */
  tracking_domain_id?: string | null;
  /**
   * The resolved tracking domain, on the single-campaign read. Links are
   * branded only while `status` is `active`; any other status means the send
   * falls back to the platform link host.
   */
  tracking_domain?: { id: string; domain: string; status: string } | null;
  /** Returned by the single-campaign read: why this campaign will not schedule yet. */
  blocked?: Array<{ code: string; message: string }>;
  require_approval?: boolean;
  approval_status?: EmailCampaignApprovalStatus;
  /** ISO 8601 date-time of the last accepted test send, or null. */
  last_tested_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface ListEmailCampaignsQuery extends EmailPageQuery {
  status?: EmailCampaignStatus;
  search?: string;
}

interface CreateEmailSequenceStepBase {
  template_id: string;
  /** Defaults to the template's subject. */
  subject?: string;
  preheader?: string | null;
}

/** A follow-up that waits calendar days and sends at a local time of day. */
export interface CreateEmailSequenceDaysStep extends CreateEmailSequenceStepBase {
  /** Days after the previous email; 0 is later the same day. 0-365; on a triggered campaign 1-365 (0 is a 400), counted from the day that person's previous email was sent. */
  delay_days: number;
  /** Local time of day in the campaign's time zone, "HH:MM" (for example "08:30"). */
  send_time: string;
  delay_hours?: never;
}

/**
 * A follow-up that waits real hours after the previous email, with no
 * `send_time`. On a broadcast it still respects the campaign's send window: if
 * it would land outside, it goes when the window next opens. On a triggered
 * campaign it is that person's own previous send plus `delay_hours`.
 */
export interface CreateEmailSequenceHoursStep extends CreateEmailSequenceStepBase {
  /** Real hours after the previous email, 1-72. */
  delay_hours: number;
  delay_days?: never;
  send_time?: never;
}

/** Days with a time of day, or hours; a step that gives both is a 400 (and does not compile). */
export type CreateEmailSequenceStepRequest =
  | CreateEmailSequenceDaysStep
  | CreateEmailSequenceHoursStep;

/** One email of a sequence as `getEmailCampaign` returns it, the first email included. */
export interface EmailSequenceStep {
  id: string;
  position: number;
  /** Days after the previous email; `null` for an hour step. */
  delay_days: number | null;
  /** Real hours after the previous email, 1-72; `null` for a day step. */
  delay_hours: number | null;
  /** Local "HH:MM" of a day step; `null` for an hour step. */
  send_time: string | null;
  template_id?: string | null;
  subject?: string | null;
  preheader?: string | null;
  [key: string]: unknown;
}

/** The sequence a campaign belongs to; returned by `getEmailCampaign` only, `null` for a broadcast with no follow-ups. */
export interface EmailCampaignSequence {
  steps: EmailSequenceStep[];
  [key: string]: unknown;
}

/** At least one of `stop_on_reply` and `stop_on_click` must be true when there are steps (400 at `sequence.stop_on_reply`); an opt-out always ends them. */
export interface CreateEmailSequenceRequest {
  /** Default true: a reply ends that person's follow-ups; it reaches the sender's reply address directly from that person and is also recorded by the platform. */
  stop_on_reply?: boolean;
  /** Default false: a click on a tracked link in any of the sequence's emails ends that person's follow-ups. */
  stop_on_click?: boolean;
  /**
   * Default false. True sends each follow-up as a reply in the first email's
   * thread (In-Reply-To and References name the recipient's earlier emails,
   * subject "Re: <first email's subject>"); step subjects are then set for you.
   */
  thread_replies?: boolean;
  /** Up to 9 follow-ups, in order. */
  steps: CreateEmailSequenceStepRequest[];
}

export interface CreateEmailCampaignRequest extends SendTagFields, SkipDaysField {
  name: string;
  sender_identity_id: string;
  /**
   * 1-50 list ids. A campaign without `trigger` needs `list_ids` or a
   * non-empty `tag_ids`; a triggered campaign takes neither lists nor tags.
   */
  list_ids?: string[];
  suppression_list_ids?: string[];
  template_id?: string;
  subject?: string;
  preheader?: string;
  html?: string;
  source_code?: string;
  refcode?: string;
  append_utm?: boolean;
  is_repermission?: boolean;
  /**
   * Tracking domain for this campaign's tracked links, open pixel, unsubscribe
   * page and browser view, so recipients see your own `links.` host. Must be an
   * active tracking domain your organization owns or inherits. Omit to let the
   * platform pick the obvious default (the one matching your sending domain's
   * root, or your only one); pass `null` to force the platform link host.
   */
  tracking_domain_id?: string | null;
  require_approval?: boolean;
  /**
   * Give this campaign follow-ups: `steps` are sent in order, each either
   * `delay_days` after the previous email at `send_time` in the campaign's
   * time zone, or `delay_hours` real hours after it, to the people the first email reached, skipping anyone who
   * left (a reply with `stop_on_reply`, a click with `stop_on_click`),
   * unsubscribed, bounced or complained. Schedule the first email to schedule
   * them all; one test send tests every email. Beside `trigger` each person is
   * on their own clock: `delay_days` must be 1 to 365 (0 is a 400) and counts
   * from the calendar day that person's previous email was sent, and
   * `delay_hours` counts from the moment it was.
   */
  sequence?: CreateEmailSequenceRequest;
  /**
   * Makes this a triggered campaign: no list, recipients arrive when the
   * trigger fires, and each address is sent it at most once. Cannot be
   * combined with `list_ids` or tags; a `sequence` is accepted. Start it with
   * `scheduleEmailCampaign` and no `scheduled_at`; stop it with
   * `endEmailCampaign`.
   */
  trigger?: Trigger;
  /** One of the six `ScheduleTimezone` zones; default America/New_York. Where a `next_day` trigger start and follow-up send times fall. */
  timezone?: ScheduleTimezone;
  /** Triggered campaigns only (400 otherwise): "HH:MM", required with a `next_day` trigger start. */
  sequence_send_time?: string;
}

export interface TestEmailCampaignResult {
  sent: number;
  recipients: string[];
  [key: string]: unknown;
}

export interface ScheduleEmailCampaignRequest {
  /** ISO 8601 date-time. Omit to send now. */
  scheduled_at?: string;
  /** Required for a tag-triggered campaign's first start; refused (400) for any other campaign. */
  audience?: TriggerAudience;
}

export interface ResumeEmailCampaignInput {
  /** ISO 8601 date-time (Z or offset). Omit or `null` to resume now; more than a minute ahead plans the resume. */
  resume_at?: string | null;
}

export interface EmailCampaignStats {
  campaign_id: string;
  status: string;
  tiles?: Record<string, unknown>;
  links?: Array<{
    id: string;
    url: string;
    label: string | null;
    is_donation_link: boolean;
    clicks: number;
    unique_clicks: number;
  }>;
  /** Always true: test and seed sends are excluded from every figure. */
  excludes_test_and_seed?: boolean;
  /** Per-tag audience figures. Null when the campaign targets no tags. */
  tags?: EmailCampaignTagStats[] | null;
  [key: string]: unknown;
}

/** One tag's row in `EmailCampaignStats.tags`. Figures are null where they do not apply to the role or were never recorded. */
export interface EmailCampaignTagStats {
  tag_id: string;
  name: string;
  role: 'recipients' | 'required' | 'suppression';
  in_audience: number | null;
  sent: number | null;
  delivered: number | null;
  left_out: number | null;
}

export interface DeletedResult {
  deleted?: boolean;
  [key: string]: unknown;
}

/**
 * Template body. `editor` is `'html'` for a template imported or hand-written
 * as HTML, or `'document'` for one built in the dashboard's document editor;
 * both are readable here as rendered HTML only. This surface only accepts
 * HTML content on create. Updating the `content` of a `'document'` template
 * returns `409 CONFLICT` with `details.reason` set to `'TEMPLATE_IS_DOCUMENT'`:
 * edit it in the dashboard, or convert it to an HTML template first.
 */
export interface EmailTemplateContent {
  subject: string | null;
  preheader: string | null;
  html: string | null;
  text: string | null;
  editor: "html" | "document";
}

export interface EmailTemplate {
  id: string;
  name: string;
  description: string | null;
  content: EmailTemplateContent;
  thumbnail_url: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

/**
 * Deliverability and compliance findings for the saved HTML, in the same shape
 * the dashboard renders. Typed loosely because the rule set grows without a
 * version bump; read `errors` and `warnings` and show the rest verbatim.
 */
export interface EmailTemplateLint {
  errors?: unknown[];
  warnings?: unknown[];
  [key: string]: unknown;
}

/**
 * Create and update return the saved template plus its lint findings. The save
 * succeeds regardless, but a campaign will not schedule while `lint.errors` is
 * non-empty, so check it here rather than at send time.
 */
export interface EmailTemplateWithLint extends EmailTemplate {
  lint?: EmailTemplateLint;
}

export interface ListEmailTemplatesQuery extends EmailPageQuery {
  /** Case-insensitive substring match, 1-255 characters. */
  search?: string;
}

export interface CreateEmailTemplateRequest {
  /** 1-255 characters. */
  name: string;
  content: {
    /** 1-900 characters. */
    subject: string;
    /** Up to 255 characters. */
    preheader?: string;
    /** 1 character to 2 MB. */
    html: string;
    /** Up to 500 KB. Generated from the HTML when omitted. */
    text?: string;
  };
  /** Up to 2000 characters. */
  description?: string;
}

export type EmailTemplateDraftStatus =
  "queued" | "running" | "ready" | "failed";

/**
 * INSUFFICIENT_BALANCE here means the wallet emptied mid-generation, which
 * leaves the draft failed and unbilled. A wallet that cannot cover the draft
 * up front is rejected at request time with a 402 instead, and no draft row
 * is created.
 */
export type EmailTemplateDraftErrorCode =
  "EMAIL_DRAFT_INVALID" | "EMAIL_DRAFT_MODEL_ERROR" | "INSUFFICIENT_BALANCE";

// ---------------------------------------------------------------------------
// A/B tests
// ---------------------------------------------------------------------------

/** One version of a broadcast's message. */
export interface ProjectVariantInput {
  /** Up to 20 characters. Defaults to its letter: A, B, C. */
  label?: string;
  message_text: string;
  /** A version with media is sent as MMS, one without as SMS. */
  media_ids?: string[];
  /** Share of the audience, 1-99. Send it on every version, adding up to 100, or on none. */
  weight_percent?: number;
}

export interface ProjectVariant {
  id: string;
  label: string;
  weight_percent: number;
  protocol: ProjectProtocol;
  message_text: string;
  media_urls: string[];
  [key: string]: unknown;
}

export interface ProjectVariantStats extends ProjectVariant {
  /** The first version is the one the others are compared with. */
  position: number;
  sent: number;
  delivered: number;
  failed: number;
  /** Null when it could not be read in time; likewise `respondents` and `opt_outs`. */
  replies: number | null;
  respondents: number | null;
  opt_outs: number | null;
  clicks_total: number;
  clicks_unique: number;
  /** Percentages. */
  delivery_rate: number | null;
  response_rate: number | null;
  opt_out_rate: number | null;
  click_through_rate: number | null;
  /** Percent change from the first version; null on the first. */
  lift_vs_a: {
    response_rate?: number | null;
    click_through_rate?: number | null;
    opt_out_rate?: number | null;
    [key: string]: unknown;
  };
}

/** AI reply settings of a broadcast. Everything is off unless you turn it on. */
export interface ProjectAiFields {
  /** Write an AI reply to each person who texts back, for approval. Each one written is charged. */
  ai_responses_enabled?: boolean;
  /**
   * Autopilot: send AI replies without approval. Needs `ai_responses_enabled`
   * and `ai_reply_limit`. A hostile reply always waits for a person.
   */
  ai_auto_send?: boolean;
  /** The most AI replies autopilot sends in one conversation, 1-100. */
  ai_reply_limit?: number | null;
  /** Start the first AI reply in each conversation by saying it is from an automated assistant. */
  ai_disclosure_enabled?: boolean;
  /** What a reply should move the person toward. Up to 500 characters. */
  goal?: string | null;
  /** Facts an AI reply may state. Up to 2,000 characters. */
  additional_context?: string | null;
}

// ---------------------------------------------------------------------------
// Project report
// ---------------------------------------------------------------------------

export interface GetProjectReportQuery {
  /** Comma-separated: `insights`, `variants`. Defaults to both. */
  sections?: string;
}

export interface ProjectReport {
  project_id: string;
  /** What people replied, by reaction and by issue. */
  insights?: ProjectReplyTopics & { pending: number };
  /** Null when the project has one message. */
  variants?: ProjectVariantStats[] | null;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Drafts: AI replies waiting for approval
// ---------------------------------------------------------------------------

export type DraftStatus = 'pending' | 'approved' | 'sent' | 'rejected';

/** `platform` is a reply Political Comms AI wrote; `outside` one you submitted. */
export type DraftOrigin = 'platform' | 'outside';

export interface DraftActor {
  type: 'person' | 'api_key' | 'autopilot';
  id: string | null;
  name: string | null;
}

export interface DraftInboundMessage {
  message_id: string;
  /**
   * Null once the message is past retention, as is `received_at`. Also null on a
   * submit, approve or reject made with a key that lacks `public:read`.
   */
  text: string | null;
  received_at: string | null;
}

/** The record behind an approved AI reply. */
export interface DraftAudit {
  id: string;
  conversation_id: string;
  project_id: string;
  organization_id: string;
  message_id: string | null;
  text: string;
  answered: DraftInboundMessage;
  origin: DraftOrigin;
  context: Record<string, unknown> | null;
  validation: Record<string, unknown> | null;
  disclosed: boolean;
  approved_by: DraftActor;
  approved_at: string | null;
  created_at: string;
  [key: string]: unknown;
}

export interface Draft {
  draft_id: string;
  conversation_id: string;
  project_id: string;
  organization_id: string;
  status: DraftStatus;
  text: string | null;
  origin: DraftOrigin;
  /** Your label from `submitDraft`; null on platform drafts. */
  model: string | null;
  disclosed: boolean;
  in_reply_to: DraftInboundMessage;
  /** The sent message; null until then. */
  message_id: string | null;
  approved_by: DraftActor | null;
  rejected_by: DraftActor | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  /**
   * Null until approved, and on a submit, approve or reject made with a key that
   * lacks `public:read`.
   */
  audit: DraftAudit | null;
  [key: string]: unknown;
}

export interface ListDraftsQuery {
  organization_id?: string;
  project_id?: string;
  conversation_id?: string;
  status?: DraftStatus;
  /** Rows per page. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

export interface SubmitDraftRequest {
  conversation_id: string;
  /** One plain text message of 160 characters or fewer: no emoji, curly quotes or long dashes. */
  text: string;
  /** Defaults to the newest inbound message. */
  in_reply_to_message_id?: string;
  /** Your label for the AI that wrote it, up to 64 characters. */
  model?: string;
}

export interface ApproveDraftRequest {
  /** The draft's `updated_at` as you read it, with the wording you are approving. */
  updated_at: string;
  /** Wording to send instead of the draft's. */
  text?: string;
}

// ---------------------------------------------------------------------------
// Generations: text written on request
// ---------------------------------------------------------------------------

export interface BroadcastGenerationRequest {
  kind: 'broadcast';
  /** What the text should get people to do, up to 500 characters. */
  goal: string;
  protocol: ProjectProtocol;
  /** Facts, links and dates a text may use, up to 2,000 characters. */
  context?: string | null;
  /** 1-3, default 1. */
  max_segments?: number;
  /** Write for this project: its brand and footer apply, and its organization pays. */
  project_id?: string | null;
  /** Who pays when there is no `project_id`. Defaults to the key's organization. */
  organization_id?: string;
}

export interface ReportSummaryGenerationRequest {
  kind: 'report_summary';
  /** A project that has sent. */
  project_id: string;
}

export type CreateGenerationRequest = BroadcastGenerationRequest | ReportSummaryGenerationRequest;

export interface BroadcastGenerationResult {
  kind: 'broadcast';
  variants: Array<{
    message_text: string;
    segments: number;
    warnings: Array<{ code: string; severity: 'high' | 'medium' | 'low'; message: string }>;
  }>;
}

export interface ReportSummaryGenerationResult {
  kind: 'report_summary';
  summary: string;
  generated_at: string;
}

export type GenerationResult = BroadcastGenerationResult | ReportSummaryGenerationResult;

// ---------------------------------------------------------------------------
// Status webhooks (opt-in per endpoint). Ids and statuses only, never text.
// ---------------------------------------------------------------------------

/** The JSON body of a webhook delivery. Verify its signature before parsing. */
export interface WebhookEvent<Type extends string, Payload> {
  data: {
    event_type: Type;
    /** With `event_type`, the deduplication key. */
    id: string;
    occurred_at: string;
    payload: Payload & { contact: Record<string, unknown> | null };
  };
  meta: { attempt: number; max_attempts: number };
}

export interface DraftStatusChangedPayload {
  draft_id: string;
  conversation_id: string;
  project_id: string;
  status: 'pending' | 'sent' | 'rejected';
  origin: DraftOrigin;
  in_reply_to_message_id: string;
  /** Set when `status` is `sent`. */
  message_id: string | null;
}

export interface ConversationStatusChangedPayload {
  conversation_id: string;
  project_id: string;
  status: 'needs_person';
  /**
   * Why no reply will go out by itself. `reply_limit_reached` is sent once, when
   * automatic replies stop at the project's `ai_reply_limit`. New reasons may be added.
   */
  reason: 'hostile_reply' | 'not_sent' | 'no_draft' | 'reply_limit_reached' | (string & {});
  /** The inbound message. */
  message_id: string;
  draft_id: string | null;
}

export type DraftStatusChangedEvent = WebhookEvent<'draft.status_changed', DraftStatusChangedPayload>;

export type ConversationStatusChangedEvent = WebhookEvent<
  'conversation.status_changed',
  ConversationStatusChangedPayload
>;
