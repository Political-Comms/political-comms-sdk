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
   * returns the cached first response when the same key is replayed. A key used before
   * with a different body is a 422 `IDEMPOTENCY_MISMATCH`, and one that is not 16-200
   * printable ASCII characters a 422 `IDEMPOTENCY_KEY_INVALID`; nothing is done.
   */
  idempotencyKey?: string;
  /** AbortSignal to cancel the request. */
  signal?: AbortSignal;
}

/**
 * Options for a call that spends money and needs your own key: 16-200 printable
 * characters, such as a UUID. Store it before the call so a retry can reuse it.
 */
export interface IdempotentRequestOptions extends RequestOptions {
  idempotencyKey: string;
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

export interface CursorQuery {
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. Never parse or build one. */
  cursor?: string;
}

/** Who approved a project or an email campaign. */
export interface ApprovedBy {
  type: "api_key" | "user";
  /** The API key's name, or the person's. Null when an approver decided from the emailed link. */
  name: string | null;
}

/** What a paid call cost the organization. */
export interface Charge {
  product:
    | "brand_registration"
    | "brand_vetting"
    | "campaign_verify"
    | "campaign_activation"
    | "phone_number_rental";
  /** The fee at your organization's price, in dollars with two decimals. */
  amount: string;
  currency: "USD";
  /**
   * `charged`: taken from the balance by this call. `already_paid`: paid by an
   * earlier call and not taken again. `refunded`: taken and returned, because
   * the registry refused. `held` and `pending`: not settled yet; the next
   * submit does not charge again.
   */
  status: "charged" | "already_paid" | "refunded" | "held" | "pending";
}

/** Success envelope of a paid call: `charge` sits beside `data`, and is null when nothing was owed. */
export interface ChargedResponse<T> extends ApiResponse<T> {
  charge: Charge | null;
}

// ---------------------------------------------------------------------------
// Organizations and hierarchy
// ---------------------------------------------------------------------------

export interface Organization {
  id?: string;
  display_name?: string;
  /** Set only when your key reaches the parent, so it is null for your key's own organization. */
  parent_org_name?: string | null;
  status?: string;
  created_at?: string;
  [key: string]: unknown;
}

/**
 * What this organization has set itself. The logo, tab icon and title are inherited from
 * the nearest organization above that has one, so null means inherited, not missing.
 * Colors, corners and font are not inherited.
 */
export interface OrganizationBranding {
  /**
   * Browser tab title, and the brand name shown to the organizations below when this one
   * has its own app domain. Null: inherited.
   */
  page_title: string | null;
  /** Address of the organization's own logo. Null: inherited. */
  logo_url: string | null;
  /** Address of the organization's own browser tab icon. Null: inherited. */
  favicon_url: string | null;
  /**
   * Brand color for buttons and links, as hue, saturation and lightness: `215 60% 35%`.
   * Null: the default color.
   */
  primary_color: string | null;
  /** Brand color in dark mode, in the same form. Null: worked out from `primary_color`. */
  primary_color_dark: string | null;
  /** How round buttons and cards are. Null: the default. */
  corner_style: "sharp" | "rounded" | "pill" | null;
  /** The app font. Null: the default. */
  font: "system" | "inter" | "serif" | "mono" | null;
  [key: string]: unknown;
}

/**
 * One organization, as `getOrganization` returns it. `name` here is `display_name` on
 * `listOrganizations`.
 */
export interface OrganizationDetail {
  /** Pass it as `organization_id` to work in this organization. */
  id: string;
  /** The organization directly above. Set only when your key reaches it, so it is null for your key's own organization. */
  parent_id: string | null;
  /** The name the app shows for the organization. */
  name: string;
  /** The account contact's first name. */
  contact_first_name: string;
  /** The account contact's last name. */
  contact_last_name: string;
  /** The account contact's email address. */
  contact_email: string;
  /**
   * `active` can be used. `suspended`, `inactive` and `requested` (awaiting approval)
   * cannot send.
   */
  status: "active" | "suspended" | "inactive" | "requested";
  /** The account contact's phone, a US number in E.164 format. */
  phone: string | null;
  /** Where people in this organization, and in the ones below it, are told to ask for help. */
  support_email: string | null;
  /** Where billing email goes. */
  billing_email: string | null;
  /** An `http` or `https` address. */
  website: string | null;
  /** Mailing address, first line. */
  street: string | null;
  /** Mailing address, second line. */
  street2: string | null;
  /** Mailing address, city. */
  city: string | null;
  /** Mailing address, two-letter state or territory code. */
  state: string | null;
  /** Mailing address, ZIP code. */
  postal_code: string | null;
  branding: OrganizationBranding;
  /** When it was created. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  [key: string]: unknown;
}

export interface CreateOrganizationRequest {
  /** The organization to create it under. Defaults to your key's own. */
  organization_id?: string;
  /** The name the app shows for the organization. */
  name: string;
  /** The account contact's first name. */
  contact_first_name: string;
  /** The account contact's last name. */
  contact_last_name: string;
  /** The account contact's email address. */
  contact_email: string;
  /** The account contact's phone, a US number in E.164 format. */
  phone?: string | null;
  /** Where people in this organization, and in the ones below it, are told to ask for help. */
  support_email?: string | null;
  /** Where billing email goes. */
  billing_email?: string | null;
  /** An `http` or `https` address. */
  website?: string | null;
  /** Mailing address, first line. */
  street?: string | null;
  /** Mailing address, second line. */
  street2?: string | null;
  /** Mailing address, city. */
  city?: string | null;
  /** Mailing address, two-letter state or territory code. */
  state?: string | null;
  /** Mailing address, ZIP code. */
  postal_code?: string | null;
}

/**
 * `logo_media_id` and `favicon_media_id` replace the `logo_url` and `favicon_url` of the
 * read.
 */
export interface UpdateOrganizationBranding {
  /**
   * Browser tab title, and the brand name shown to the organizations below when this one
   * has its own app domain. Null: inherited.
   */
  page_title?: string | null;
  /**
   * Id of a ready image from `GET /media`, up to 2 MB, in any organization your key
   * reaches. The image is copied, so deleting the media file later does not remove the
   * logo. Null: go back to the inherited logo.
   */
  logo_media_id?: string | null;
  /** The browser tab icon, set the same way. */
  favicon_media_id?: string | null;
  /**
   * Brand color for buttons and links, as hue, saturation and lightness: `215 60% 35%`.
   * Null: the default color.
   */
  primary_color?: string | null;
  /** Brand color in dark mode, in the same form. Null: worked out from `primary_color`. */
  primary_color_dark?: string | null;
  /** How round buttons and cards are. Null: the default. */
  corner_style?: "sharp" | "rounded" | "pill" | null;
  /** The app font. Null: the default. */
  font?: "system" | "inter" | "serif" | "mono" | null;
}

/**
 * Send only the fields to change, at least one. Inside `branding` too, a field you leave
 * out keeps its value and null clears it.
 */
export interface UpdateOrganizationRequest extends Partial<Omit<CreateOrganizationRequest, "organization_id">> {
  branding?: UpdateOrganizationBranding;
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
  /** The organization directly above. Set only when your key reaches it, so it is null for your key's own organization. */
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
  /**
   * The organization that owns the brand. The same value as `org_id`, under the name
   * every newer resource uses.
   */
  organization_id?: string;
  /** Why the registry refused the brand. Null unless `status` is `REGISTRATION_FAILED`. */
  status_reason?: string | null;
  /**
   * When `status` last changed. Null on a brand whose status has not changed since this
   * field was added.
   */
  status_updated_at?: string | null;
  /** `pending`, `complete`, `failed` or `expired`; null when no vetting was requested. */
  vetting_status?: string | null;
  /** Vetting score, 0 to 100; null until a vetting completes. */
  vetting_score?: number | null;
  /** When the vetting completed. */
  vetted_at?: string | null;
  /** When the vetting expires and must be renewed. */
  vetting_expires_at?: string | null;
  /** When the brand was last changed. */
  updated_at?: string;
  [key: string]: unknown;
}

export interface ListBrandsQuery {
  organization_id?: string;
}

export type BrandEntityType =
  | "PRIVATE_PROFIT"
  | "PUBLIC_PROFIT"
  | "NON_PROFIT"
  | "GOVERNMENT";

export type BrandVertical =
  | "AGRICULTURE"
  | "COMMUNICATION"
  | "CONSTRUCTION"
  | "EDUCATION"
  | "ENERGY"
  | "ENTERTAINMENT"
  | "FINANCIAL"
  | "GAMBLING"
  | "GOVERNMENT"
  | "HEALTHCARE"
  | "HOSPITALITY"
  | "INSURANCE"
  | "MANUFACTURING"
  | "NGO"
  | "POLITICAL"
  | "REAL_ESTATE"
  | "RETAIL"
  | "TECHNOLOGY";

export interface BrandContactNumber {
  /** US number in E.164 format. */
  phone: string;
  /** Who the number belongs to. */
  label?: string;
}

/**
 * One 10DLC brand, as `getBrand` and every brand write return it. The fields differ from
 * the rows of `listBrands`.
 */
export interface BrandDetail {
  /** Brand ID. */
  id: string;
  /** The organization that owns the brand. */
  organization_id: string;
  /** Legal name, exactly as on the organization's tax filing. */
  company_name: string;
  /** The name recipients know (the DBA name). Defaults to `company_name`. */
  display_name: string | null;
  /** Legal form. Required before `submit`. */
  entity_type: string | null;
  /**
   * Industry. Use `POLITICAL` for campaigns, committees and PACs. Defaults to
   * `COMMUNICATION`.
   */
  vertical: string | null;
  /** Employer Identification Number, as `XX-XXXXXXX`. Required before `submit`. */
  ein: string | null;
  /** Contact email the registry may write to. Required before `submit`. */
  email: string | null;
  /** Contact phone, a US number in E.164 format. Required before `submit`. */
  phone: string | null;
  /** Contact first name. Required before `submit`. */
  first_name: string | null;
  /** Contact last name. Required before `submit`. */
  last_name: string | null;
  /** The organization's website, with its scheme. Required before `submit`. */
  website: string | null;
  /** Street address. Required before `submit`. */
  street: string | null;
  /** City. Required before `submit`. */
  city: string | null;
  /**
   * Two-letter code of a US state, the District of Columbia or a territory. Required
   * before `submit`.
   */
  state: string | null;
  /** 5-digit ZIP or ZIP+4. Required before `submit`. */
  postal_code: string | null;
  /** Only `US` brands can be registered. */
  country: string | null;
  /** Ticker symbol. Required before `submit` when `entity_type` is `PUBLIC_PROFIT`. */
  stock_symbol: string | null;
  /**
   * Exchange the stock trades on. Required before `submit` when `entity_type` is
   * `PUBLIC_PROFIT`.
   */
  stock_exchange: string | null;
  /** Short internal note. Never sent to the registry or to recipients. */
  notes: string | null;
  /**
   * `DRAFT`: saved, not submitted. `REGISTRATION_PENDING`: with the registry. `OK`:
   * registered. `REGISTRATION_FAILED`: refused; see `status_reason`.
   */
  status: "DRAFT" | "REGISTRATION_PENDING" | "OK" | "REGISTRATION_FAILED";
  /** Why the registry refused the brand. Null unless `status` is `REGISTRATION_FAILED`. */
  status_reason: string | null;
  /** When `status` last changed. Null when that was before this was recorded. */
  status_updated_at: string | null;
  /**
   * The registry's identity check: `UNVERIFIED`, `SELF_DECLARED`, `VERIFIED` or
   * `VETTED_VERIFIED`.
   */
  identity_status: string | null;
  /** The registry's ID for the brand; null until it is registered. */
  tcr_brand_id: string | null;
  /** `pending`, `complete`, `failed` or `expired`; null when no vetting was requested. */
  vetting_status: string | null;
  /** Vetting score, 0 to 100; null until a vetting completes. */
  vetting_score: number | null;
  /** The kind of vetting on record. */
  vetting_class: string | null;
  /** When the vetting completed. */
  vetted_at: string | null;
  /** When the vetting expires and must be renewed. */
  vetting_expires_at: string | null;
  /** Numbers that receive test sends for this brand. */
  test_numbers: BrandContactNumber[];
  /** Numbers added to every send for this brand. */
  seed_numbers: BrandContactNumber[];
  /** When the brand was created. */
  created_at: string;
  /** When the brand was last changed. */
  updated_at: string;
  [key: string]: unknown;
}

/** Only `company_name` is required to save a draft. */
export interface CreateBrandRequest {
  /** The organization to create the brand in. Defaults to your key's own. */
  organization_id?: string;
  /**
   * A verified Campaign Verify request in your key's organizations. Its token is put on
   * the new brand and reaches the registry when the brand is registered, so no `vet`
   * call is needed. A request that is not verified, or has expired, is a `409`; a token
   * Campaign Verify no longer accepts is a `422`. Either way no brand is created.
   */
  campaign_verify_request_id?: string;
  /** Legal name, exactly as on the organization's tax filing. */
  company_name: string;
  /** The name recipients know (the DBA name). Defaults to `company_name`. */
  display_name?: string;
  /** Legal form. Required before `submit`. */
  entity_type?: BrandEntityType;
  /**
   * Industry. Use `POLITICAL` for campaigns, committees and PACs. Defaults to
   * `COMMUNICATION`.
   */
  vertical?: BrandVertical;
  /** Employer Identification Number, as `XX-XXXXXXX`. Required before `submit`. */
  ein?: string;
  /** Contact email the registry may write to. Required before `submit`. */
  email?: string;
  /** Contact phone, a US number in E.164 format. Required before `submit`. */
  phone?: string;
  /** Contact first name. Required before `submit`. */
  first_name?: string;
  /** Contact last name. Required before `submit`. */
  last_name?: string;
  /** The organization's website, with its scheme. Required before `submit`. */
  website?: string;
  /** Street address. Required before `submit`. */
  street?: string;
  /** City. Required before `submit`. */
  city?: string;
  /**
   * Two-letter code of a US state, the District of Columbia or a territory. Required
   * before `submit`.
   */
  state?: string;
  /** 5-digit ZIP or ZIP+4. Required before `submit`. */
  postal_code?: string;
  /** Only `US` brands can be registered. */
  country?: "US";
  /** Ticker symbol. Required before `submit` when `entity_type` is `PUBLIC_PROFIT`. */
  stock_symbol?: string;
  /**
   * Exchange the stock trades on. Required before `submit` when `entity_type` is
   * `PUBLIC_PROFIT`.
   */
  stock_exchange?: string;
  /** Short internal note. Never sent to the registry or to recipients. */
  notes?: string;
  /** Numbers that receive test sends for this brand. Replaces the list. */
  test_numbers?: BrandContactNumber[];
  /** Numbers added to every send for this brand, billed like any recipient. Replaces the list. */
  seed_numbers?: BrandContactNumber[];
}

/**
 * Send only the fields to change. Once the brand is registered (`status` `OK`) only
 * `email`, `phone`, `website`, `notes`, `test_numbers` and `seed_numbers` can change.
 */
export type UpdateBrandRequest = Partial<
  Omit<CreateBrandRequest, "organization_id" | "campaign_verify_request_id">
>;

/**
 * `external` orders a paid third-party vetting. `existing` applies a Campaign Verify
 * token the committee already holds, free.
 */
export type VetBrandRequest =
  | { type: "external" }
  | {
      type: "existing";
      /** The token Campaign Verify issued to the committee. Treat it as a secret. */
      campaign_verify_token: string;
    };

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
   * The campaign's lifecycle status is `status` in GET /hierarchy. Use
   * `registration_status` instead: it has the same values, except that two of these
   * name a vendor.
   */
  campaign_status?: string | null;
  /**
   * Registration status at the registry and the carriers, in names you can show your own
   * clients. Null until the campaign is submitted for registration. `PROVIDER_ACCEPTED`
   * and `PROVIDER_REJECTED` are the messaging provider's review.
   */
  registration_status?:
    | "TCR_PENDING"
    | "TCR_SUSPENDED"
    | "TCR_EXPIRED"
    | "TCR_ACCEPTED"
    | "TCR_FAILED"
    | "PROVIDER_ACCEPTED"
    | "PROVIDER_REJECTED"
    | "MNO_PENDING"
    | "MNO_ACCEPTED"
    | "MNO_REJECTED"
    | "MNO_PROVISIONED"
    | "MNO_PROVISIONING_FAILED"
    | null;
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
  /** The organization that owns the campaign: its brand's. */
  organization_id?: string;
  /** What the campaign is for, in plain words. Required before `submit`. */
  description?: string | null;
  /**
   * The registry's use case. Fixed once the campaign has been submitted. A political
   * brand must use `POLITICAL` (a for-profit political brand may also use
   * `POLLING_VOTING`).
   */
  use_case?: string | null;
  /**
   * `draft`: saved, not submitted. `submitted`: being sent to the registry.
   * `pending_approvals`: with the registry or the carriers. `active`: accepted by the
   * registry; it can send once `sendable` is true. `failed`: not registered, because the
   * registry refused it or could not be reached; `status_reason` says which, and it can
   * be corrected and submitted again. `rejected`: refused by the registry or a carrier
   * after it was registered, see `status_reason`. `suspended` and `expired`: ended by
   * the registry or a carrier. `deleted`: deactivated; only in the list with
   * `ended: true`.
   */
  status?:
    | "draft"
    | "submitted"
    | "pending_approvals"
    | "active"
    | "failed"
    | "rejected"
    | "suspended"
    | "expired"
    | "deleted";
  /** When it ended; null when an expired campaign's date is not known. Only with `ended: true`. */
  ended_at?: string | null;
  /** Why the campaign is failed, rejected, suspended or expired. Null in every other status. */
  status_reason?: string | null;
  /**
   * When `status` last changed, or when the registry or the carriers last answered: it
   * also moves when `sendable` turns `true` and `status` stays `active`. Null when
   * that was before this was recorded.
   */
  status_updated_at?: string | null;
  /**
   * True once the carriers have approved the campaign (`campaign_status` is
   * `MNO_PROVISIONED`). Only a sendable campaign can send.
   */
  sendable?: boolean;
  /** The registry's ID for the campaign; null until it is registered. */
  tcr_campaign_id?: string | null;
  /**
   * One to five messages like the ones you will send. Each must name the brand. Most use
   * cases need two; `submit` says when more are needed. Replaces the list.
   */
  sample_messages?: string[];
  /** How a person agrees to receive these messages. Required before `submit`. */
  message_flow?: string | null;
  /** The reply to HELP, as declared to the registry. */
  help_message?: string | null;
  /** The confirmation a person gets when they opt in, as declared to the registry. */
  optin_message?: string | null;
  /** The confirmation a person gets when they opt out, as declared to the registry. */
  optout_message?: string | null;
  /** Help keywords declared to the registry, for example `HELP`. Stored in capitals. */
  declared_help_keywords?: string[];
  /**
   * Opt-in keywords declared to the registry, for example `START`. Stored in capitals.
   * The extra keywords your sender answers are `optin_keywords`.
   */
  declared_optin_keywords?: string[];
  /**
   * Opt-out keywords declared to the registry, for example `STOP`. Stored in capitals.
   * The extra keywords your sender answers are `optout_keywords`.
   */
  declared_optout_keywords?: string[];
  /**
   * Whether messages carry links. When true, at least one sample must contain a link.
   * Defaults to false.
   */
  embedded_link?: boolean;
  /** Whether messages carry phone numbers. Defaults to false. */
  embedded_phone?: boolean;
  /** Whether the campaign will use 50 or more numbers. Defaults to false. */
  number_pool?: boolean;
  /** Whether the content is age-gated. Defaults to false. */
  age_gated?: boolean;
  /** Whether the content is about direct lending or loans. Defaults to false. */
  direct_lending?: boolean;
  /** Whether people opt in before receiving messages. Defaults to true. */
  subscriber_optin?: boolean;
  /** Whether people can opt out by keyword. Defaults to true. */
  subscriber_optout?: boolean;
  /** Whether people can ask for help by keyword. Defaults to true. */
  subscriber_help?: boolean;
  /** Link to the privacy policy. */
  privacy_policy_link?: string | null;
  /** Link to the terms and conditions. */
  terms_and_conditions_link?: string | null;
  /**
   * Things the registry is likely to question, such as sample messages that read alike.
   * Empty when there are none. A warning never blocks a submit.
   */
  warnings?: string[];
  /** When the campaign was sent to the registry. */
  submitted_at?: string | null;
  /** When the carriers approved it. */
  approved_at?: string | null;
  /** When the campaign was last changed. */
  updated_at?: string;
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
  /**
   * `true` lists the campaigns that are over instead: deactivated, or expired with no
   * phone number left on them. Those of a deleted brand are included.
   */
  ended?: boolean;
}

export type CampaignUseCase =
  | "2FA"
  | "ACCOUNT_NOTIFICATION"
  | "CUSTOMER_CARE"
  | "DELIVERY_NOTIFICATION"
  | "FRAUD_ALERT"
  | "HIGHER_EDUCATION"
  | "LOW_VOLUME"
  | "MARKETING"
  | "MIXED"
  | "POLLING_VOTING"
  | "PUBLIC_SERVICE_ANNOUNCEMENT"
  | "SECURITY_ALERT"
  | "AGENTS_FRANCHISES"
  | "CARRIER_EXEMPT"
  | "CHARITY"
  | "EMERGENCY"
  | "K12_EDUCATION"
  | "M2M"
  | "POLITICAL"
  | "PROXY"
  | "PUBLIC_SAFETY_RESTRICTED"
  | "SOCIAL"
  | "SOLE_PROPRIETOR"
  | "SWEEPSTAKE"
  | "TRIAL"
  | "UCAAS_HIGH"
  | "UCAAS_LOW";

/** `brand_id`, `name` and `use_case` are enough to save a draft. */
export interface CreateCampaignRequest {
  /** The organization that owns the brand. Defaults to your key's own. */
  organization_id?: string;
  /** The brand to register the campaign under. */
  brand_id: string;
  /** Your name for the campaign. */
  name: string;
  /** What the campaign is for, in plain words. Required before `submit`. */
  description?: string;
  /**
   * The registry's use case. Fixed once the campaign has been submitted. A political
   * brand must use `POLITICAL` (a for-profit political brand may also use
   * `POLLING_VOTING`).
   */
  use_case: CampaignUseCase;
  /**
   * One to five messages like the ones you will send. Each must name the brand. Most use
   * cases need two; `submit` says when more are needed. Replaces the list.
   */
  sample_messages?: string[];
  /** How a person agrees to receive these messages. Required before `submit`. */
  message_flow?: string;
  /** The reply to HELP, as declared to the registry. */
  help_message?: string;
  /** The confirmation a person gets when they opt in, as declared to the registry. */
  optin_message?: string;
  /** The confirmation a person gets when they opt out, as declared to the registry. */
  optout_message?: string;
  /** Help keywords declared to the registry, for example `HELP`. Stored in capitals. */
  declared_help_keywords?: string[];
  /**
   * Opt-in keywords declared to the registry, for example `START`. Stored in capitals.
   * The extra keywords your sender answers are `optin_keywords`.
   */
  declared_optin_keywords?: string[];
  /**
   * Opt-out keywords declared to the registry, for example `STOP`. Stored in capitals.
   * The extra keywords your sender answers are `optout_keywords`.
   */
  declared_optout_keywords?: string[];
  /**
   * Whether messages carry links. When true, at least one sample must contain a link.
   * Defaults to false.
   */
  embedded_link?: boolean;
  /** Whether messages carry phone numbers. Defaults to false. */
  embedded_phone?: boolean;
  /** Whether the campaign will use 50 or more numbers. Defaults to false. */
  number_pool?: boolean;
  /** Whether the content is age-gated. Defaults to false. */
  age_gated?: boolean;
  /** Whether the content is about direct lending or loans. Defaults to false. */
  direct_lending?: boolean;
  /** Whether people opt in before receiving messages. Defaults to true. */
  subscriber_optin?: boolean;
  /** Whether people can opt out by keyword. Defaults to true. */
  subscriber_optout?: boolean;
  /** Whether people can ask for help by keyword. Defaults to true. */
  subscriber_help?: boolean;
  /** Link to the privacy policy. */
  privacy_policy_link?: string;
  /** Link to the terms and conditions. */
  terms_and_conditions_link?: string;
  /**
   * Short internal note. Never sent to the registry or to recipients. Send `null` to
   * clear it.
   */
  notes?: string | null;
}

/**
 * Send only the fields to change. Which fields a campaign takes depends on its status: a
 * registered campaign in review takes `name`, `sample_messages`, `message_flow`,
 * `help_message` and `embedded_link`, an approved one only `notes` and the six reply
 * settings.
 */
export interface UpdateCampaignRequest
  extends Partial<Omit<CreateCampaignRequest, "organization_id" | "brand_id">> {
  /** Custom text added before the stock reply to STOP. null when none is set. */
  optout_reply_prefix?: string | null;
  /** Custom text added after the stock reply to STOP. null when none is set. */
  optout_reply_suffix?: string | null;
  /** Extra words that opt a person out, beyond the standard ones. Empty when stock. */
  optout_keywords?: string[];
  /** Custom text added before the stock reply to START. null when none is set. */
  optin_reply_prefix?: string | null;
  /** Custom text added after the stock reply to START. null when none is set. */
  optin_reply_suffix?: string | null;
  /** Extra words that opt a person back in, beyond the standard ones. Empty when stock. */
  optin_keywords?: string[];
}

export interface SubmitCampaignRequest {
  /**
   * Why the refusal should be reviewed again, and what you changed. Only for a
   * registered campaign that was refused.
   */
  appeal_reason?: string;
}

export interface DeactivateCampaignResult {
  id: string;
  deactivated: boolean;
  [key: string]: unknown;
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
  /**
   * One organization's view: the domains it owns are `own`, and those a parent shares
   * with it are `inherited`.
   */
  organization_id?: string;
}

/** One DNS record to create at your DNS provider; a host with several values is listed once per value. */
export interface DomainDnsRecord {
  type: "CNAME" | "A" | "TXT";
  /** The full host name of the record. */
  host: string;
  /** The value to enter exactly as shown. */
  value: string;
}

export interface DomainWarning {
  /**
   * `reputation_flagged`: a reputation service lists the domain. `young_domain`: it was
   * registered recently. New codes may be added.
   */
  code: "reputation_flagged" | "young_domain" | (string & {});
  /** The domain the warning is about, which can be the root of the one added. */
  domain: string;
  /** A sentence to show a person. */
  message: string;
}

/** A link or app domain of your own that the platform serves. Discriminate on `purpose`. */
export interface Domain {
  /** A link domain's `id` is what a project takes as `link_tracking_domain_id`. */
  id: string;
  domain: string;
  purpose: "link" | "app";
  status:
    | "pending_verification"
    | "dns_verified"
    | "provisioning_certificate"
    | "provisioning_cloudfront"
    | "active"
    | "failed"
    | "suspended";
  /** Why setup failed, or that an active domain's DNS records can no longer be found. */
  status_reason: string | null;
  organization_id: string;
  /** Link domains only; null on an app domain. */
  shared_with_sub_organizations: boolean | null;
  /** The records that point the domain here. */
  dns_records: DomainDnsRecord[];
  /** While the domain waits on you: when setup gives up and the setup fee is returned. */
  publish_records_by: string | null;
  /** Link domains only; null on an app domain. */
  health: LinkDomainHealth | null;
  /** Link domains only: the short internal note set in the app. */
  notes: string | null;
  verified_at: string | null;
  created_at: string | null;
  /** On the answer to `createDomain` only: the setup fee charged, in dollars. */
  setup_fee?: string | null;
  /**
   * On the answer to adding a domain only: things to know about a link domain. The domain
   * is added either way. Empty when there is nothing to report, when the check could not
   * answer, and for app domains.
   */
  warnings?: DomainWarning[];
  /** On the answer to `verifyDomain` only: what this check found. */
  verification?: {
    /** True when this check found the records; the domain is live when `status` is `active`. */
    verified: boolean;
    /** True when the domain had failed and this call started its setup again. */
    restarted: boolean;
    /** True when starting again charged the setup fee. */
    setup_fee_charged: boolean;
    /** What to do next, in plain words. */
    message: string | null;
  };
  [key: string]: unknown;
}

/** A domain name bought through the platform. */
export interface DomainRegistration {
  id: string;
  domain: string;
  purpose: "registration";
  status: "submitted" | "processing" | "active" | "failed" | "lapsed";
  organization_id: string;
  /** What the name was bought for. `link` is a subdomain, or `@` for the name itself. */
  uses: { email: boolean; app: string | null; link: string | null };
  /** What the first year cost, in dollars; null for a name not bought here. */
  total: string | null;
  /** `add_funds` when the balance did not cover a use's setup fee. */
  action_needed: "add_funds" | null;
  /** True once every use is set up. */
  records_complete: boolean;
  expires_at: string | null;
  created_at: string | null;
  [key: string]: unknown;
}

/** The price of a name. Nothing was bought or charged. */
export interface DomainQuote {
  domain: string;
  purpose: "registration";
  status: "quote";
  available: boolean;
  /** False when names with this ending are not sold here. */
  ending_offered: boolean;
  /** The first year, in dollars; send it back as `expected_total` to buy. */
  total: string | null;
  /** What each later year costs at today's prices. */
  yearly_renewal: string | null;
  /** False when your organization's details are incomplete and a purchase would be refused. */
  registrant_complete: boolean;
  /** The organization details still needed. */
  registrant_missing: string[];
  /** Similar names that can be bought. */
  suggestions: Array<{ domain: string; total: string | null; yearly_renewal: string | null }>;
  [key: string]: unknown;
}

export interface ListDomainsQuery {
  /** `registration` lists the names bought here. Left out: link and app domains. */
  purpose?: "link" | "app" | "registration";
  /** Defaults to your key's own organization. */
  organization_id?: string;
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

/** Add a domain you already own. */
export interface AddDomainRequest {
  /** The host name, without `https://` or a path. */
  domain: string;
  /** `link` for tracked links, `app` for the sign-in address. */
  purpose: "link" | "app";
  /** Link domains only; defaults to true. */
  shared_with_sub_organizations?: boolean;
  purchase?: false;
  organization_id?: string;
}

/** Buy a domain. Without `expected_total` the answer is only the price. */
export interface BuyDomainRequest {
  /** The name to buy, such as `example.org`. */
  domain: string;
  purchase: true;
  /** What to set up on the name; at least one. */
  uses: {
    /** Send email from the name. */
    email?: boolean;
    /** A one-word app subdomain. */
    app?: string;
    /** A one-word link subdomain, or `@` for the name itself. */
    link?: string;
  };
  /** The `total` from the price answer. Send it to buy at that price. */
  expected_total?: number | string;
  organization_id?: string;
}

export type CreateDomainRequest = AddDomainRequest | BuyDomainRequest;

/** A price (`status: 'quote'`), an added domain, or a purchase. */
export type CreateDomainResult = DomainQuote | Domain | DomainRegistration;

export interface DeleteDomainQuery {
  /** The active link domain that takes over the unsent work of the one being removed. */
  replacement_id?: string;
}

export interface DeleteDomainResult {
  id: string;
  deleted: boolean;
  /** Work moved to `replacement_id`. */
  moved: { projects: number; email_campaigns: number };
  /** Until when links already sent keep working; null when the domain stopped at once. */
  links_work_until: string | null;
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
  /** Your own note on the number; null when unset and on shared rows. */
  description?: string | null;
  /** When the number was parked (not sending, not billed; released after 30 days). Null when in use. */
  parked_at?: string | null;
  [key: string]: unknown;
}

export interface PhoneNumberShare {
  /** The sub-organization the number is shared with. */
  organization_id: string;
  organization_name: string;
  /** The name that organization sees the number under. */
  nickname: string;
  created_at: string;
}

/**
 * One phone number, plus who it is shared with and its STOP and START reply
 * settings. The settings apply to a short code; any other number reads null texts
 * and empty keyword lists.
 */
export interface PhoneNumberDetail extends PhoneNumber {
  /** Custom text added before the stock reply to STOP. null when none is set. */
  optout_reply_prefix?: string | null;
  /** Custom text added after the stock reply to STOP. null when none is set. */
  optout_reply_suffix?: string | null;
  /** Extra words that opt a person out, beyond the standard ones. Empty when stock. */
  optout_keywords?: string[];
  /** Custom text added before the stock reply to START. null when none is set. */
  optin_reply_prefix?: string | null;
  /** Custom text added after the stock reply to START. null when none is set. */
  optin_reply_suffix?: string | null;
  /** Extra words that opt a person back in, beyond the standard ones. Empty when stock. */
  optin_keywords?: string[];
  /** Empty when shared with none, and always empty on a shared row. */
  shares: PhoneNumberShare[];
}

export interface CreatePhoneNumberRequest {
  /** 1-25 numbers from `listAvailablePhoneNumbers`, in E.164 form. */
  numbers: string[];
  /** The 10DLC campaign that takes local numbers. Not sent with toll-free numbers. */
  campaign_id?: string;
  /** The organization that takes toll-free numbers. Not sent with `campaign_id`. */
  organization_id?: string;
}

export interface ListAvailablePhoneNumbersQuery {
  /** `local` (default) numbers go on a 10DLC campaign; `toll_free` are verified on their own. */
  type?: "local" | "toll_free";
  /** Three digits, such as `512`, or a toll-free prefix such as `833`. */
  area_code?: string;
  /** Two-letter state code. */
  state?: string;
  city?: string;
  /** Digits the number must contain, up to 7. */
  contains?: string;
  /** The most numbers to return, 1-50, default 20. */
  limit?: number;
}

export interface AvailablePhoneNumber {
  /** E.164 form. */
  number: string;
  type: "local" | "toll_free";
  /** Two-letter state, when the carrier gives one. */
  state: string | null;
  /** The rate center or city, when the carrier gives one. */
  city: string | null;
  features: Array<"sms" | "mms" | "voice">;
}

export interface UpdatePhoneNumberRequest {
  /** Your own note, up to 100 characters; null clears it. */
  description?: string | null;
  /** For a parked 10DLC number: the campaign that takes it. */
  campaign_id?: string;
  /** For a parked toll-free number: `false` puts it back into use. */
  parked?: false;
  /** The whole list of sub-organizations the number is shared with; one left out loses it. */
  shares?: Array<{ organization_id: string; nickname: string }>;
  /** Short codes only, like the five below: sending one for another number is a 400. */
  optout_reply_prefix?: string | null;
  /** Custom text added after the stock reply to STOP; null clears it. */
  optout_reply_suffix?: string | null;
  /** Extra words that opt a person out. Replaces the list; [] is stock. */
  optout_keywords?: string[];
  /** Custom text added before the stock reply to START; null clears it. */
  optin_reply_prefix?: string | null;
  /** Custom text added after the stock reply to START; null clears it. */
  optin_reply_suffix?: string | null;
  /** Extra words that opt a person back in. Replaces the list; [] is stock. */
  optin_keywords?: string[];
}

export interface ReleasedPhoneNumber {
  id: string;
  released: boolean;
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
  /** Short internal note. Never sent to the carrier. */
  notes?: string | null;
  /**
   * Why the carrier refused the verification and what to change, in words you can show
   * your own clients. Null unless `status` is `Rejected`.
   */
  status_reason?: string | null;
  /** When `status` last changed; null when that is not on record. */
  status_updated_at?: string | null;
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

export type TollFreeUseCase =
  | "2FA"
  | "App Notifications"
  | "Appointments"
  | "Auctions"
  | "Auto Repair Services"
  | "Bank Transfers"
  | "Billing"
  | "Booking Confirmations"
  | "Business Updates"
  | "COVID-19 Alerts"
  | "Career Training"
  | "Chatbot"
  | "Conversational / Alerts"
  | "Courier Services & Deliveries"
  | "Emergency Alerts"
  | "Events & Planning"
  | "Financial Services"
  | "Fraud Alerts"
  | "Fundraising"
  | "General Marketing"
  | "General School Updates"
  | "HR / Staffing"
  | "Healthcare Alerts"
  | "Housing Community Updates"
  | "Insurance Services"
  | "Job Dispatch"
  | "Legal Services"
  | "Mixed"
  | "Motivational Reminders"
  | "Notary Notifications"
  | "Order Notifications"
  | "Political"
  | "Public Works"
  | "Real Estate Services"
  | "Religious Services"
  | "Repair and Diagnostics Alerts"
  | "Rewards Program"
  | "Surveys"
  | "System Alerts"
  | "Voting Reminders"
  | "Waitlist Alerts"
  | "Webinar Reminders"
  | "Workshop Alerts";

/** Estimated messages a month. */
export type TollFreeMessageVolume =
  | "10"
  | "100"
  | "1,000"
  | "10,000"
  | "100,000"
  | "250,000"
  | "500,000"
  | "750,000"
  | "1,000,000"
  | "5,000,000"
  | "10,000,000+";

interface TollFreeVerificationFields {
  /**
   * IDs of the toll-free numbers to verify, owned by the same organization. Required
   * before `submit`. Cannot change after the first submit.
   */
  phone_number_ids?: string[];
  /**
   * The kind of organization. Required before `submit`. Sets `use_case` (`Political` for
   * `political`, `Mixed` for the others) unless you send one in the same request.
   */
  org_type?: "political" | "501c3" | "501c4";
  /**
   * What the messages are for, as the carrier lists it. `Political` needs a
   * `campaign_verify_token`.
   */
  use_case?: TollFreeUseCase;
  /** Estimated messages a month. Required before `submit`. */
  message_volume?: TollFreeMessageVolume;
  /** Legal name of the organization. Required before `submit`. */
  business_name?: string;
  /** The organization's website, with its scheme. Required before `submit`. */
  corporate_website?: string;
  /** Street address. Required before `submit`. */
  business_addr1?: string;
  /** City. Required before `submit`. */
  business_city?: string;
  /** State. Required before `submit`. */
  business_state?: string;
  /** ZIP code. Required before `submit`. */
  business_zip?: string;
  /** Contact first name. Required before `submit`. */
  business_contact_first_name?: string;
  /** Contact last name. Required before `submit`. */
  business_contact_last_name?: string;
  /**
   * Contact email. Use an address at the website's domain: carriers often refuse one
   * that is not. Required before `submit`.
   */
  business_contact_email?: string;
  /** Contact phone in E.164 format. Required before `submit`. */
  business_contact_phone?: string;
  /** Tax or registration number, such as the EIN. Required before `submit`. */
  business_registration_number?: string;
  /** What kind of number that is, such as `EIN`. Required before `submit`. */
  business_registration_type?: string;
  /** Two-letter ISO code of the country that issued it. Required before `submit`. */
  business_registration_country?: string;
  /** What you send and to whom. Required before `submit`. */
  use_case_summary?: string;
  /** A sample message. Required before `submit`. */
  production_message_content?: string;
  /** How people agree to receive the messages. Required before `submit`. */
  opt_in_workflow?: string;
  /** Pages or images that show the opt-in. The website is sent when there are none. */
  opt_in_workflow_image_urls?: string[];
  /** Whether the messages carry age-restricted content. */
  age_gated_content?: boolean;
}

/** An update clears any of these with null. */
interface TollFreeVerificationOptionalFields {
  /** Trade name. The legal name is sent when there is none. */
  doing_business_as?: string;
  /** Second address line. */
  business_addr2?: string;
  /** Legal form. */
  entity_type?: "SOLE_PROPRIETOR" | "PRIVATE_PROFIT" | "PUBLIC_PROFIT" | "NON_PROFIT" | "GOVERNMENT";
  /**
   * Anything else the reviewer should know. Required before `submit` with six or more
   * numbers: say why you need them.
   */
  additional_information?: string;
  /** Keywords people text to opt in. */
  opt_in_keywords?: string;
  /** The reply to HELP. */
  help_message_response?: string;
  /** The reply that confirms an opt-in. */
  opt_in_confirmation_response?: string;
  /** Privacy policy page. */
  privacy_policy_url?: string;
  /** Terms and conditions page. */
  terms_and_condition_url?: string;
  /** The reseller or software vendor filing for the organization, if any. */
  isv_reseller?: string;
  /**
   * Campaign Verify token for toll-free. Required before `submit` when `use_case` is
   * `Political`. Treat it as a secret; it is never returned.
   */
  campaign_verify_token?: string;
  /** Short internal note. Never sent to the carrier. Null clears it. */
  notes?: string | null;
}

/** Only `name` is required to save a draft. */
export interface CreateTollFreeVerificationRequest
  extends TollFreeVerificationFields, TollFreeVerificationOptionalFields {
  /** The organization to create it in. Defaults to your key's own. */
  organization_id?: string;
  /** Your name for this verification. */
  name: string;
}

/** Send only the fields to change. Once the carrier holds the verification, only `notes` can change. */
export type UpdateTollFreeVerificationRequest = TollFreeVerificationFields & {
  [Field in keyof TollFreeVerificationOptionalFields]?: TollFreeVerificationOptionalFields[Field] | null;
} & { name?: string };

// ---------------------------------------------------------------------------
// Campaign Verify requests
//
// The check that a political committee is who it says it is, which carriers
// require before a political 10DLC brand may send.
// ---------------------------------------------------------------------------

export type CampaignVerifyRequestStatus =
  | "DRAFT"
  | "REQUESTED"
  | "IN_REVIEW"
  | "APPROVED"
  | "PIN_SENT"
  | "VERIFIED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

/**
 * Committee type code. Federal (FEC) codes are the single letters (`H` House, `S`
 * Senate, `P` Presidential, `N`/`Q` PAC, `X`/`Y` party, and the rest of the FEC list).
 * State, local and tribal codes are `CA` candidate, `PA` PAC, `PT` party, `BA` ballot
 * measure, `OT` other.
 */
export type CampaignVerifyCommitteeType =
  | "C"
  | "D"
  | "E"
  | "H"
  | "I"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "S"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z"
  | "CA"
  | "PA"
  | "OT"
  | "BA"
  | "PT";

/**
 * A token Campaign Verify issued for a verified committee. A registry takes it as proof
 * of the verification.
 */
export interface CampaignVerifyToken {
  /** Token ID. */
  id: string;
  /**
   * The token, in the form a registry takes. Present only in the answer to
   * `verifyCampaignVerifyRequestPin`; null everywhere else. Call that again on a verified
   * request to get it again. Treat it as a secret: whoever holds it can register a brand
   * on this verification.
   */
  token: string | null;
  /** The last four characters of the token, to tell tokens apart. */
  token_last4: string | null;
  /** What the token is for: `tcr` (10DLC), or `mno` (short code and toll-free). */
  service: string;
  /** `10dlc`, `short` or `tfree`. */
  channel: string;
  /** When Campaign Verify issued it. */
  created_at: string | null;
  /** When it stops being accepted. */
  expires_at: string | null;
  /** True once the token was revoked. */
  revoked: boolean;
  [key: string]: unknown;
}

export interface CampaignVerifyRequest {
  /** Request ID. */
  id: string;
  /** The organization that owns the request. */
  organization_id: string;
  /**
   * The brand the verification is on. Null until a brand names the request, or a token
   * is imported onto one.
   */
  brand_id: string | null;
  /** The committee's name, exactly as on its filing. */
  name: string;
  /**
   * `DRAFT`: saved, not submitted. `REQUESTED` and `IN_REVIEW`: with Campaign Verify.
   * `APPROVED` and `PIN_SENT`: approved, waiting for the PIN sent to the filing contact.
   * `VERIFIED`: done; `tokens` holds the token. `REJECTED` and `WITHDRAWN`: closed
   * without a verification. `EXPIRED`: verified, and `expires_at` has passed.
   */
  status: CampaignVerifyRequestStatus;
  /** Reserved for the reason behind a refusal. Always null today: Campaign Verify gives none. */
  status_reason: string | null;
  /** When `status` last changed. Passing `expires_at` does not move it. */
  status_updated_at: string | null;
  /**
   * `native`: submitted through this API or the dashboard. `imported`: verified
   * elsewhere and brought in by its token.
   */
  origin: "native" | "imported";
  /**
   * Committee type code. Federal (FEC) codes are the single letters (`H` House, `S`
   * Senate, `P` Presidential, `N`/`Q` PAC, `X`/`Y` party, and the rest of the FEC list).
   * State, local and tribal codes are `CA` candidate, `PA` PAC, `PT` party, `BA` ballot
   * measure, `OT` other. `null` on a renewal draft of a request imported without one,
   * until it is set.
   */
  committee_type: CampaignVerifyCommitteeType | null;
  /**
   * `federal` for a committee registered with the FEC; `state` for a state, local or
   * tribal committee. `null` only on a request imported without one.
   */
  campaign_locale: "federal" | "state" | null;
  /** The committee's general contact email. */
  general_campaign_email: string | null;
  /**
   * Level of a `state` committee. Required when `campaign_locale` is `state`; a
   * `federal` committee has none.
   */
  locality: string | null;
  /** City or county. Required when `locality` is `local`. */
  city_county: string | null;
  /** Tribal nation. Required when `locality` is `tribal`. */
  tribal_location: string | null;
  /** FEC committee ID. Required before `submit` when `campaign_locale` is `federal`. */
  fec_committee_id: string | null;
  /** The committee's EIN. Required before `submit`. */
  committee_ein: string | null;
  /**
   * The committee's website, with its scheme. Required before `submit` when
   * `campaign_locale` is `state`.
   */
  campaign_website: string | null;
  /**
   * The email on the committee's filing. With `verification_method: email`, the PIN is
   * sent here. Required before `submit`.
   */
  filing_email: string | null;
  /**
   * The phone number on the committee's filing. With `verification_method: text`, the
   * PIN is sent here. Required before `submit`.
   */
  filing_phone_number: string | null;
  /**
   * Where the committee's filing can be read online. A federal committee's must be on
   * fec.gov. Required before `submit`.
   */
  filing_url: string | null;
  /** How to find the committee on the page at `filing_url`, when the link does not open on it. */
  filing_url_instructions: string | null;
  /** Street address on the filing. Required before `submit`. */
  filing_address_line1: string | null;
  /** Second address line. */
  filing_address_line2: string | null;
  /** City on the filing. Required before `submit`. */
  filing_city: string | null;
  /** Two-letter state code on the filing. Required before `submit`. */
  filing_state: string | null;
  /** 5-digit ZIP or ZIP+4 on the filing. Required before `submit`. */
  filing_zip: string | null;
  /** Only `US` committees can be verified. */
  filing_country: string | null;
  /**
   * How Campaign Verify sends the PIN: to `filing_email` or by text to
   * `filing_phone_number`. Required before `submit`.
   */
  verification_method: string | null;
  /**
   * The election the committee is campaigning in, as `YYYY-MM-DD`. Required before
   * `submit` for a federal `H`, `P`, `S` or `U` committee and a state `CA` or `PT`
   * committee. A past date is accepted while the committee is still campaigning (a
   * runoff).
   */
  election_date: string | null;
  /**
   * When the verification ends: the close of its election cycle. Null until the request
   * is submitted.
   */
  expires_at: string | null;
  /**
   * True when `renew` will open a draft for the next cycle: the request is verified, a
   * new cycle has begun, and it has not been renewed.
   */
  renewable: boolean;
  /** The request this one renews. */
  renewed_from_id: string | null;
  /** The request that renews this one. */
  renewed_by_id: string | null;
  /**
   * The tokens issued for this verification, newest first. Empty until the request is
   * verified.
   */
  tokens: CampaignVerifyToken[];
  /** When the request was created. */
  created_at: string;
  /** When the request was last changed. */
  updated_at: string;
  [key: string]: unknown;
}

export interface ListCampaignVerifyRequestsQuery extends CursorQuery {
  /** `EXPIRED` matches a request whose `expires_at` has passed, and no other value then matches it. */
  status?: CampaignVerifyRequestStatus;
  /** Defaults to your key's own organization. */
  organization_id?: string;
}

/** An update clears any of these with null. */
interface CampaignVerifyFilingFields {
  /**
   * Level of a `state` committee. Required when `campaign_locale` is `state`; a
   * `federal` committee has none.
   */
  locality?: "state" | "local" | "tribal";
  /** City or county. Required when `locality` is `local`. */
  city_county?: string;
  /** Tribal nation. Required when `locality` is `tribal`. */
  tribal_location?: string;
  /** FEC committee ID. Required before `submit` when `campaign_locale` is `federal`. */
  fec_committee_id?: string;
  /** The committee's EIN. Required before `submit`. */
  committee_ein?: string;
  /**
   * The committee's website, with its scheme. Required before `submit` when
   * `campaign_locale` is `state`.
   */
  campaign_website?: string;
  /**
   * The email on the committee's filing. With `verification_method: email`, the PIN is
   * sent here. Required before `submit`.
   */
  filing_email?: string;
  /**
   * The phone number on the committee's filing. With `verification_method: text`, the
   * PIN is sent here. Required before `submit`.
   */
  filing_phone_number?: string;
  /**
   * Where the committee's filing can be read online. A federal committee's must be on
   * fec.gov. Required before `submit`.
   */
  filing_url?: string;
  /** How to find the committee on the page at `filing_url`, when the link does not open on it. */
  filing_url_instructions?: string;
  /** Street address on the filing. Required before `submit`. */
  filing_address_line1?: string;
  /** Second address line. */
  filing_address_line2?: string;
  /** City on the filing. Required before `submit`. */
  filing_city?: string;
  /** Two-letter state code on the filing. Required before `submit`. */
  filing_state?: string;
  /** 5-digit ZIP or ZIP+4 on the filing. Required before `submit`. */
  filing_zip?: string;
  /** Only `US` committees can be verified. */
  filing_country?: "US";
  /**
   * How Campaign Verify sends the PIN: to `filing_email` or by text to
   * `filing_phone_number`. Required before `submit`.
   */
  verification_method?: "email" | "text";
  /**
   * The election the committee is campaigning in, as `YYYY-MM-DD`. Required before
   * `submit` for a federal `H`, `P`, `S` or `U` committee and a state `CA` or `PT`
   * committee. A past date is accepted while the committee is still campaigning (a
   * runoff).
   */
  election_date?: string;
}

/** Saves a draft. Nothing is sent or charged until `submitCampaignVerifyRequest`. */
export interface CreateCampaignVerifyDraftRequest extends CampaignVerifyFilingFields {
  /** The organization to create the request in. Defaults to your key's own. */
  organization_id?: string;
  /** The committee's name, exactly as on its filing. */
  name: string;
  /** The committee's general contact email. */
  general_campaign_email: string;
  /**
   * Committee type code. Federal (FEC) codes are the single letters (`H` House, `S`
   * Senate, `P` Presidential, `N`/`Q` PAC, `X`/`Y` party, and the rest of the FEC list).
   * State, local and tribal codes are `CA` candidate, `PA` PAC, `PT` party, `BA` ballot
   * measure, `OT` other.
   */
  committee_type: CampaignVerifyCommitteeType;
  /**
   * `federal` for a committee registered with the FEC; `state` for a state, local or
   * tribal committee.
   */
  campaign_locale: "federal" | "state";
}

/** Brings in a verification issued elsewhere by its token, and puts it on a brand. Free. */
export interface ImportCampaignVerifyRequest {
  /** The token Campaign Verify issued to the committee. Treat it as a secret. */
  token: string;
  /** The brand to put the verification on. */
  brand_id: string;
}

export type CreateCampaignVerifyRequestRequest =
  | CreateCampaignVerifyDraftRequest
  | ImportCampaignVerifyRequest;

/** Drafts only. Send only the fields to change. */
export type UpdateCampaignVerifyRequestRequest = {
  [Field in keyof CampaignVerifyFilingFields]?: CampaignVerifyFilingFields[Field] | null;
} & Partial<
  Pick<
    CreateCampaignVerifyDraftRequest,
    "name" | "general_campaign_email" | "committee_type" | "campaign_locale"
  >
>;

export interface VerifyCampaignVerifyPinRequest {
  /** The PIN from the email or text Campaign Verify sent. */
  pin: string;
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
  /**
   * Which file column fills which field, including tags assigned automatically.
   * Empty for a list that did not come from a file. The phone column is included when
   * it was recorded; see `field_mapping_complete`.
   */
  field_mapping?: ContactListFieldMapping[];
  /**
   * False when the list came from a file but the column its phone numbers came from was
   * not recorded, which is the case for text lists imported before this field existed.
   */
  field_mapping_complete?: boolean;
  /** The list's counts as of its import and updates since. For live opt-outs per person, use `listContactListMembers`. */
  stats?: ContactListStats;
  [key: string]: unknown;
}

export type ContactListField =
  | "phone"
  | "email"
  | "first_name"
  | "last_name"
  | "address"
  | "address_line_2"
  | "city"
  | "state"
  | "zip"
  | "custom";

export interface ContactListFieldMapping {
  /** The column's header in the file. A file with no header row names its columns `Column 1`, `Column 2` and so on. */
  column: string;
  field: ContactListField;
  /** The merge tag of a `custom` field. Present when `field` is `custom`, and only then. */
  name?: string;
}

export interface ContactListStats {
  /** Phone numbers on the list, or emails when it has only emails. */
  total: number;
  /** Valid phone numbers left after duplicates, bad numbers and opt-outs. */
  textable: number;
  /** Emails that can be sent to. */
  emailable: number;
  /** Phone numbers that had opted out, or unsubscribed emails when the list has only emails. */
  opted_out: number;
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
  /**
   * Which column fills which field, instead of `phone_column`, `email_column`
   * and `merge_tags`. Map `phone`, `email`, or both; each column and each
   * field once.
   */
  field_mapping?: ContactListFieldMapping[];
}

/** Imports a file sent through `createUpload` instead of one at a `source_url`. */
export interface ImportUploadedContactListRequest extends Omit<ImportContactListRequest, "source_url"> {
  /** The upload's `id`. Importing the same upload again returns the first import. */
  upload_id: string;
  source_url?: never;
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

/** One person on a contact list. This is personal data. */
export interface ContactListMember {
  /**
   * Identifies this entry on this list. Text, up to 36 characters: a UUID on the `text`
   * side, a whole number written as text on the `email` side. Store it as text and send
   * it back unchanged.
   */
  id: string;
  /**
   * Phone number in E.164 format. On the `email` side, the phone as it was in the file,
   * or null.
   */
  phone: string | null;
  /**
   * Email address. On the `text` side, the address found in one of the file's email
   * columns, or null.
   */
  email: string | null;
  /** Whether the person has opted out of texts (`text` side) or email (`email` side). */
  opted_out: boolean;
  /**
   * The person's merge tag values, by tag name. A tag with no value for this person is
   * left out.
   */
  fields: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ListContactListMembersQuery extends CursorQuery {
  /** Which side of the list to read. Defaults to the phone numbers, or the emails of an email-only list. Send the same value with every page. */
  channel?: ContactListChannel;
}

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

export interface CreateUploadRequest {
  /**
   * What the file is for. `contact_file`: a CSV of phone numbers, emails, or both, for
   * `POST /contact-lists/import`.
   */
  purpose: "contact_file";
  /** The file's name. */
  filename: string;
  /** The file's type. Send the same value as the `Content-Type` of the upload. */
  content_type: "text/csv" | "application/csv" | "application/vnd.ms-excel" | "text/plain";
  /**
   * The file's exact size in bytes, at most 524288000 (500 MB). Storage refuses a file
   * of any other size.
   */
  size_bytes: number;
  /**
   * The organization the file belongs to, one your key reaches. Defaults to the key's
   * own. The import must be for the same organization.
   */
  organization_id?: string;
}

export interface Upload {
  /** The upload's ID. Pass it as `upload_id` to the operation that uses the file. */
  id: string;
  /** What the file is for. */
  purpose: "contact_file";
  /** The organization the file belongs to. */
  organization_id: string;
  /** The request that sends the file. */
  upload: {
    /** HTTP method. */
    method: "PUT";
    /**
     * Where to send the file's bytes. Works once. Treat it as a secret: anyone holding
     * it can upload in your place.
     */
    url: string;
    /**
     * Send every one of these exactly as given, or storage refuses the file. Most HTTP
     * clients set `Content-Length` themselves.
     */
    headers: Record<string, string>;
    /** When the URL stops working. */
    expires_at: string;
  };
  /** When the upload `id` stops working. Start the import before then. */
  expires_at: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

/** A phone number or an email address your organization has contacted or tagged. */
export interface Person {
  /** Identifies the person. Use it with `GET /people/{id}/timeline`. */
  id: string;
  /** The organization this record belongs to. */
  organization_id: string;
  /**
   * Which identifier this record is for: `text` for a phone number, `email` for an email
   * address.
   */
  channel: ContactListChannel;
  /**
   * Phone number in E.164 format. On an `email` record, the phone one of your lists gave
   * for the same person, or null.
   */
  phone: string | null;
  /**
   * Email address. On a `text` record, the email one of your lists gave for the same
   * person, or null.
   */
  email: string | null;
  /** First name, from your lists. */
  first_name: string | null;
  /** Last name, from your lists. */
  last_name: string | null;
  /** When the organization first contacted this identifier. */
  first_contacted_at: string | null;
  /** The day of the last contact. */
  last_contacted_on: string | null;
  /** Last link click. */
  last_clicked_at: string | null;
  /** Last reply. */
  last_responded_at: string | null;
  /** Last donation. */
  last_donated_at: string | null;
  /** Manual tags on either identifier. */
  tags: Array<{
    /** Tag ID. */
    id: string;
    /** Tag name. */
    name: string;
    /** `manual` or `activity`. */
    kind: "manual" | "activity";
    /** The phone or email that carries the tag. */
    identifier: string;
  }>;
  /** Texting: lists and opt-outs. Null when the person has no phone number. */
  text_status: {
    /** Up to 50 of the organization's lists holding the phone number. */
    lists: Array<{
      /** Contact list ID. */
      id: string;
      /** List name. */
      name: string;
    }>;
    /** The organization's active opt-outs for the number. Empty means none. */
    opt_outs: Array<{
      /** The opt-out list holding the number. Each covers one sender, such as a brand. */
      list_name: string;
      /** How the person opted out: `Replied`, `CSV Upload`, `Tagged` or `Manual`. */
      method: string | null;
      /** When. */
      opted_out_at: string | null;
    }>;
    /** When the number opted out of every sender on the platform, or null. */
    platform_opted_out_at: string | null;
  } | null;
  /** Email: lists and suppressions. Null when the person has no email address. */
  email_status: {
    /** Up to 50 of the organization's lists holding the address. */
    lists: Array<{
      /** Contact list ID. */
      id: string;
      /** List name. */
      name: string;
      /** The address's status on that list, such as `subscribed` or `unsubscribed`. */
      status: string;
    }>;
    /**
     * What stops the organization's email to the address, from one sender or all of
     * them. Empty means nothing.
     */
    suppressions: Array<{
      /** Why, such as `unsubscribe`, `bounce_permanent` or `complaint`. */
      reason: string;
      /** When. */
      suppressed_at: string | null;
    }>;
  } | null;
  [key: string]: unknown;
}

/** Send exactly one of `phone` and `email`; the match is exact. */
export interface ListPeopleQuery extends CursorQuery {
  /** E.164, such as "+12025550123". */
  phone?: string;
  email?: string;
  /** Search this organization instead of the key's own. */
  organization_id?: string;
}

export interface TimelineText {
  /** Always `text`. */
  type: "text";
  /** Message ID. */
  id: string;
  /** When, in UTC. */
  at: string;
  /** `outbound` to the person, `inbound` from them. */
  direction: "outbound" | "inbound";
  /** Delivery status. */
  status: string | null;
  /** What was said. Null when it was erased. */
  text: string | null;
  /** Whether the content was erased at the person's request. */
  erased: boolean;
  /** Attached media. */
  media_urls: string[];
  /** Sending number. */
  from: string | null;
  /** Receiving number. */
  to: string | null;
  /** Whether it was an automatic reply, such as a STOP confirmation. */
  auto_response: boolean;
  project: {
    /** Project ID. */
    id: string;
    /** Project name. */
    name: string;
  };
  /** The tracked link in the message, or null. */
  link: {
    /** Where the tracked link leads. */
    url: string | null;
    /** First click, or null. */
    first_clicked_at: string | null;
    /** Number of clicks. */
    clicks: number;
  } | null;
  [key: string]: unknown;
}

export interface TimelineEmail {
  /** Always `email`. */
  type: "email";
  /** Message ID. */
  id: string;
  /** When, in UTC. */
  at: string;
  /** Delivery status. */
  status: string | null;
  /** The email campaign, or null. */
  campaign: {
    /** Email campaign ID. */
    id: string;
    /** Campaign name. */
    name: string | null;
  } | null;
  /** The campaign's current subject, which may have been edited since this email went out. */
  subject: string | null;
  /** Sender name. */
  from_name: string | null;
  /** Sender address. */
  from_address: string | null;
  /** Sent. */
  sent_at: string | null;
  /** Delivered. */
  delivered_at: string | null;
  /** First opened. */
  opened_at: string | null;
  /** First clicked. */
  first_clicked_at: string | null;
  /** Unsubscribed from this email. */
  unsubscribed_at: string | null;
  /** Replied. */
  replied_at: string | null;
  /** Clicks in the last 365 days, without known bots. */
  clicks: Array<{
    /** When. */
    at: string;
    /** Link clicked. */
    url: string;
  }>;
  [key: string]: unknown;
}

/** Discriminate on `type`. */
export type TimelineEntry = TimelineText | TimelineEmail;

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
// Opt-outs and opt-out groups
// ---------------------------------------------------------------------------

export interface OptOut {
  id: string;
  /** E.164 form. */
  phone: string;
  /** `replied` (the person texted STOP) cannot be removed through the API. */
  method: "manual" | "tagged" | "replied" | "uploaded";
  /** `some`: a START after a STOP reopened one campaign or number; others stay blocked. */
  blocks: "all" | "some";
  brand_id: string | null;
  toll_free_verification_id: string | null;
  /** The short code or shared number it applies to. */
  phone_number_id: string | null;
  /** When the three sender fields are null, it applies to every send of this organization. */
  organization_id: string;
  opted_out_at: string | null;
  [key: string]: unknown;
}

export interface ListOptOutsQuery {
  /** Only this number: E.164 or ten US digits. */
  phone?: string;
  /** Opt-outs that block this 10DLC brand. */
  brand_id?: string;
  /** Opt-outs that block this toll-free registration. */
  toll_free_verification_id?: string;
  /** Opt-outs that block a send from this number. */
  phone_number_id?: string;
  /** Defaults to your key's organization and every sub-organization. */
  organization_id?: string;
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

/** A phone with exactly one sender, or a conversation alone. */
export type CreateOptOutRequest =
  | {
      /** E.164 or ten US digits. */
      phone: string;
      brand_id: string;
      toll_free_verification_id?: never;
      phone_number_id?: never;
      conversation_id?: never;
    }
  | {
      phone: string;
      toll_free_verification_id: string;
      brand_id?: never;
      phone_number_id?: never;
      conversation_id?: never;
    }
  | {
      phone: string;
      /** A short code. */
      phone_number_id: string;
      brand_id?: never;
      toll_free_verification_id?: never;
      conversation_id?: never;
    }
  | {
      /** Opts the person in that conversation out of the sender it uses. */
      conversation_id: string;
      phone?: never;
      brand_id?: never;
      toll_free_verification_id?: never;
      phone_number_id?: never;
    };

export interface OptOutGroupMember {
  kind: "brand" | "toll_free" | "short_code";
  /** The brand, toll-free verification or phone number id, by `kind`. */
  id: string;
  /** For display. */
  name: string;
}

/** Senders of one organization that honor each other's opt-outs. */
export interface OptOutGroup {
  id: string;
  name: string;
  organization_id: string;
  members: OptOutGroupMember[];
  created_at: string | null;
  updated_at: string | null;
  [key: string]: unknown;
}

export interface ListOptOutGroupsQuery {
  organization_id?: string;
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

export interface CreateOptOutGroupRequest {
  /** Unique within the organization, compared without case. */
  name: string;
  organization_id?: string;
}

export interface UpdateOptOutGroupRequest {
  name?: string;
  /** Every sender the group should hold after this call; `[]` empties it. */
  members?: Array<Pick<OptOutGroupMember, "kind" | "id">>;
}

// ---------------------------------------------------------------------------
// Segments
//
// A segment is a contact list built from rules, so its `id` is also a list id.
// ---------------------------------------------------------------------------

export interface TextSegmentOperation {
  /**
   * Who the operation matches. By project: `project_delivered`, `project_clicks`,
   * `project_responses`, `project_no_responses`, `project_failed`. By list: `list_all`
   * (everyone on it), `random_sample`, `list_area_codes`, `list_carriers`,
   * `list_combine` (on any of several lists), `list_intersect` (on all of them).
   */
  type: "project_delivered" | "project_clicks" | "project_responses" | "project_no_responses" | "project_failed" | "list_all" | "random_sample" | "list_area_codes" | "list_carriers" | "list_combine" | "list_intersect";
  /**
   * What to do with the people it matches: `add` them, `subtract` them, or `intersect`
   * to keep only those already in the segment who also match.
   */
  mode?: "add" | "subtract" | "intersect";
  /** Project operations: the project. Send this or `all_projects`. */
  project_id?: string;
  /**
   * Project operations: every project of the segment's brand, or of the organization
   * when there is no `brand_id`.
   */
  all_projects?: boolean;
  /** `list_all`, `random_sample`, `list_area_codes` and `list_carriers`: the list. */
  source_list_id?: string;
  /** `list_combine` and `list_intersect`: two or more lists. */
  list_ids?: string[];
  /** `list_area_codes`: three-digit area codes. */
  area_codes?: string[];
  /** `list_carriers`: the carriers. */
  carriers?: Array<"att" | "verizon" | "tmobile" | "other" | "unknown">;
  /** `random_sample`: how many people. */
  sample_size?: number;
  /** `random_sample`: a share of the list instead of `sample_size`. */
  sample_percentage?: number;
  /** Your own note. */
  description?: string;
}

export interface TextSegmentRules {
  /** Applied in order. Each phone number counts once. */
  operations: TextSegmentOperation[];
}

export interface EmailSegmentRule {
  /**
   * What the rule looks at: `source_list` (membership of your lists), `field` (a merge
   * field), `consent_source`, `added_at` (when the address joined its list),
   * `engagement`, `donation_total`, `donation_count`, `donation_amount` (any single
   * gift), `donation_recurring`, `donation_recency`, `donation_attribute` (a field on a
   * gift), or `split` (a fixed share of the addresses).
   */
  type: "source_list" | "field" | "consent_source" | "added_at" | "engagement" | "donation_total" | "donation_count" | "donation_amount" | "donation_recurring" | "donation_recency" | "donation_attribute" | "split";
  /**
   * Every type but `split` needs one. `source_list`, `consent_source`: `in`, `not_in`.
   * `field`: `equals`, `not_equals`, `contains`, `in`, `is_empty`, `is_not_empty`.
   * `added_at`: `before`, `after`, `within_days`, `not_within_days`. `engagement`:
   * `opened`, `not_opened`, `clicked`, `not_clicked`, `sent`, `not_sent`.
   * `donation_total`, `donation_count`, `donation_amount`: `gte`, `lte`.
   * `donation_recurring`: `is`, `is_not`. `donation_recency`: `within_days`,
   * `not_within_days`. `donation_attribute`: `equals`, `contains`, `in`, `is_empty`.
   */
  operator?: string;
  /** `source_list`: the lists. Segments cannot be a source. */
  list_ids?: string[];
  /**
   * `field`: the merge field's name. `donation_attribute`: `refcode`, `source_code`,
   * `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` or
   * `page_name`.
   */
  field?: string;
  /** The value for `equals`, `not_equals` and `contains`. Case does not matter. */
  value?: string;
  /** The values for `in` and `not_in`: up to 100, or 20 for `consent_source`. */
  values?: string[];
  /** `added_at` and `donation_recency`: the number of days. */
  days?: number;
  /** `added_at` with `before` or `after`: the moment, in UTC. */
  date?: string;
  /**
   * `engagement` and the donation rules but `donation_recurring` and `donation_recency`:
   * only the last this many days. An `engagement` rule needs this, `campaign_id`, or
   * both.
   */
  within_days?: number;
  /** `engagement`: one email campaign. */
  campaign_id?: string;
  /** `donation_total` and `donation_amount`: dollars. */
  amount?: number;
  /** `donation_count`: number of gifts. */
  count?: number;
  /** `split`: start of the share, in percent. */
  from?: number;
  /**
   * `split`: end of the share, in percent. Two segments split 0 to 50 and 50 to 100
   * never overlap.
   */
  to?: number;
}

export interface EmailSegmentRules {
  /** `and`: an address must match every rule. `or`: at least one. */
  combinator?: "and" | "or";
  /**
   * Rules, or groups of rules. Groups nest three deep, and one segment holds up to 30
   * rules in all.
   */
  rules: Array<EmailSegmentRule | EmailSegmentRules>;
}

export interface Segment {
  /**
   * Identifies the segment. A segment is a contact list, so this is also its list ID:
   * use it in a project's `contact_list_ids`, or as an email campaign's `segment_id`.
   */
  id: string;
  /** Name. */
  name: string;
  /** `text` holds phone numbers, `email` holds email addresses. */
  channel: ContactListChannel;
  /** The organization it belongs to. */
  organization_id: string;
  /** Text: the brand it is for, or null. */
  brand_id: string | null;
  /** Text: the toll-free verification it is for, or null. */
  toll_free_verification_id: string | null;
  /** Text: the short code it is for, or null. */
  short_code_id: string | null;
  /** Email: the only sending domain that may use it, or null for all of them. */
  email_domain_id: string | null;
  /** `processing` while it is being built or analyzed, `ready` to send to, or `failed`. */
  status: "processing" | "ready" | "failed";
  /** The rules it was built from. */
  rules: TextSegmentRules | EmailSegmentRules;
  /** How many people it holds. Null until it is first built. */
  count: number | null;
  /** Email: whether it is rebuilt every night. Always false for text. */
  auto_refresh: boolean;
  /** When it was last built, or null. */
  last_built_at: string | null;
  /** Why it failed, or null. */
  status_reason: string | null;
  /** Created. */
  created_at: string;
  /** Last changed. */
  updated_at: string;
  [key: string]: unknown;
}

export interface ListSegmentsQuery extends CursorQuery {
  channel?: ContactListChannel;
  organization_id?: string;
}

export interface PreviewTextSegmentRequest {
  /** Always `text`. */
  channel: "text";
  /**
   * The organization to work in, one your key reaches. Defaults to the brand's,
   * verification's or short code's organization, else the key's own.
   */
  organization_id?: string;
  /**
   * The brand it is for: `all_projects` rules then cover that brand's projects only.
   * Send at most one of `brand_id`, `toll_free_verification_id` and `short_code_id`.
   */
  brand_id?: string;
  /** The toll-free verification it is for. */
  toll_free_verification_id?: string;
  /** The short code it is for. */
  short_code_id?: string;
  rules: TextSegmentRules;
}

export interface PreviewEmailSegmentRequest {
  /** Always `email`. */
  channel: "email";
  /** The organization to work in, one your key reaches. Defaults to the key's own. */
  organization_id?: string;
  rules: EmailSegmentRules;
}

export type PreviewSegmentRequest = PreviewTextSegmentRequest | PreviewEmailSegmentRequest;

export interface CreateTextSegmentRequest extends PreviewTextSegmentRequest {
  /** Name. */
  name: string;
}

export interface CreateEmailSegmentRequest extends PreviewEmailSegmentRequest {
  /** Name. */
  name: string;
  /** Let only this sending domain use it. Omit for every domain. */
  email_domain_id?: string | null;
  /** Rebuild it every night. */
  auto_refresh?: boolean;
}

export type CreateSegmentRequest = CreateTextSegmentRequest | CreateEmailSegmentRequest;

export interface SegmentPreview {
  /** `text` or `email`. */
  channel: ContactListChannel;
  /** The organization whose data was counted. */
  organization_id: string;
  /**
   * How many people match, each phone number or email address once. Null when counting
   * took too long.
   */
  count: number | null;
  /** Email: whether more than `count` match. Counting stops at 500,000. */
  capped: boolean;
  [key: string]: unknown;
}

/** A text segment is built once, so only its `name` can change. */
export interface UpdateSegmentRequest {
  /** Name. */
  name?: string;
  rules?: EmailSegmentRules;
  /** Email only: rebuild it every night. */
  auto_refresh?: boolean;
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
   * in the URL decides the kind. A file for a text must be 600 KB or smaller.
   */
  source_url: string;
  organization_id?: string;
  brand_id?: string;
  name?: string;
  /** Defaults to 'mms'. Use 'email_asset' for images an email template references: a JPEG, PNG, GIF or WebP of up to 5 MB. Contact cards, PDFs and calendar invites are 'mms' only. */
  usage?: MediaUsage;
}

/** 202 Accepted. Poll GET /media/{id} for readiness. */
export interface MediaImportResult {
  media_id?: string;
  status?: "optimizing";
  uploaded_via_api?: boolean;
  file_size_bytes?: number;
  name?: string;
  file_type?: MediaFileType;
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
  /** Who approved the project; null while it is not approved. An edit to what it sends clears it. */
  approved_by?: ApprovedBy | null;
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

/** One finding from the send check, or from checking a reply. Never blocks a send by itself. */
export interface SendCheckWarning {
  /**
   * `outside_local_hours`: at the start time, some recipients are outside 8 AM to 9 PM
   * their own time, judged by area code. `numeric_link`: a reply links to a numeric
   * address. Sending a reply with that or a `public_shortener` is a 400. New codes may be
   * added: show one you do not know as advice.
   */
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
    | 'outside_local_hours'
    | 'numeric_link'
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
  /** Triggered projects only: everyone who entered, whatever happened to them after. */
  entered_recipients?: number;
  /**
   * Triggered projects only: tagged people a `tag` trigger did not enter because they
   * are on no list the project may text.
   */
  not_in_scope_recipients?: number;
  /**
   * Broadcasts with follow-ups, while sending or paused: people still waiting for a
   * follow-up, counted up to 100,000.
   */
  follow_ups_waiting?: number;
  /** Present with `follow_ups_waiting`: true when the count stopped at 100,000. */
  follow_ups_waiting_capped?: boolean;
  /**
   * Present with `follow_ups_waiting`: when the next follow-up is due, or null when
   * nobody is waiting.
   */
  follow_ups_next_at?: string | null;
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
  /** End date in YYYY-MM-DD format. Both dates are counted in full, in UTC. */
  endDate: string;
  organizationId?: string;
  brandId?: string;
  campaignId?: string;
  /** Narrows the projects, the paging and the `summary`. */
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
  /**
   * Messages that were not sent or charged. Empty when there are none. When no
   * message was sent the request fails with 402 or 503 instead.
   */
  not_queued?: Array<{
    /** Masked recipient number, e.g. +1555****102. */
    phone: string;
    /** `SEND_ENQUEUE_FAILED`: send the test again. `INSUFFICIENT_BALANCE`: add funds first. */
    reason: 'SEND_ENQUEUE_FAILED' | 'INSUFFICIENT_BALANCE';
    /** What happened and what to do next. */
    message: string;
    /** A/B test only, when the number got its other variants: the one it did not get. */
    variant?: string;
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

export interface ProjectEstimate {
  /** The organization it was priced for. */
  organization_id: string;
  /** People who would get the first message. */
  total_recipients: number;
  /** Estimated cost in cents, follow-ups included. */
  estimated_cost_cents: number;
  /**
   * How the audience came to `total_recipients`. One person can be counted under more
   * than one reason.
   */
  audience: {
    /** Contacts on the lists and tags you named. */
    total_contacts: number;
    /** Contacts on more than one of the lists, counted once in `total_recipients`. */
    duplicates: number;
    /** Left out because they opted out. */
    opted_out: number;
    /** Left out by `suppression_list_ids` or `suppression_tag_ids`. */
    suppressed: number;
  };
  [key: string]: unknown;
}

/**
 * The broadcast body of `createProject` without the fields that do not change
 * the price. `protocol` and `message_text` are required unless `variants` is sent.
 */
export type EstimateProjectRequest = EstimateProjectFields & BroadcastMessageFields;

interface EstimateProjectFields extends CreateLinkTrackingFields, SendTagFields {
  /** Defaults to the key's own organization. */
  organization_id?: string;
  /** Defaults to 10dlc. */
  channel?: ProjectChannel;
  /** Send at least one list or one `tag_ids` entry. */
  contact_list_ids?: string[];
  suppression_list_ids?: string[];
  media_ids?: string[];
  opt_out_footer_enabled?: boolean;
  /**
   * The 10DLC campaign you will send on. With it, people opted out of its brand are left
   * out of the count. Without it only organization-wide opt-outs are.
   */
  campaign_id?: string;
  /**
   * With `channel` `toll-free`: the registration you will send on, so its opt-outs are
   * left out of the count.
   */
  toll_free_verification_id?: string;
  /**
   * The numbers you will send from (1-49). Optional. For short codes they decide which
   * opt-outs apply.
   */
  phone_number_ids?: string[];
  /** Follow-up texts, priced as if nobody replies or clicks before them. */
  follow_ups?: ProjectFollowUps;
}

export interface RejectProjectRequest {
  /** Why, for our logs only: the project does not show it. */
  reason?: string;
}

// ---------------------------------------------------------------------------
// Text templates
// ---------------------------------------------------------------------------

/** One text, one saved question, or a whole survey. */
export type TextTemplateType =
  | "broadcast"
  | "survey_question"
  | "survey";

export interface TextTemplateBroadcast {
  /**
   * The script. Merge tags such as `{first_name|Friend}` are kept as written and filled
   * in when a project is sent. At most 10 SMS parts (1,530 GSM-7 or 670 Unicode
   * characters), or 1,500 characters for MMS.
   */
  message_text: string;
  /** Media file URLs, such as the `url` of a file from `GET /media`. */
  media_urls?: string[];
  /** How it is meant to be sent. Left out: `mms` when there is media, else `sms`. */
  protocol?: ProjectProtocol;
}

export interface TextTemplateQuestion {
  /** A `multiple_choice` question needs `response_options`; an `open_ended` one takes none. */
  question_type: SurveyQuestionType;
  /**
   * The question, sent as written: the options are not added to it. Merge tags such as
   * `{first_name|Friend}` are kept as written and filled in when a project is sent. At
   * most 10 SMS parts (1,530 GSM-7 or 670 Unicode characters), or 1,500 characters for
   * MMS.
   */
  question_text: string;
  /** How it is sent. */
  message_type?: ProjectProtocol;
  /** Media file URLs, such as the `url` of a file from `GET /media`. */
  media_urls?: string[] | null;
  /** The answers it recognizes, or null. */
  response_options?: Array<{
    /** The digit a person replies with. */
    value: number;
    /** What the answer means. */
    label: string;
  }> | null;
  /** Whether the question must be answered. */
  is_required?: boolean;
}

export interface TextTemplateSurveyQuestion {
  /** Position, from 1 with no gaps. */
  sequence: number;
  /** A `multiple_choice` question needs `response_options`; an `open_ended` one takes none. */
  question_type: SurveyQuestionType;
  /**
   * The question, sent as written: the options are not added to it. Merge tags such as
   * `{first_name|Friend}` are kept as written and filled in when a project is sent. At
   * most 10 SMS parts (1,530 GSM-7 or 670 Unicode characters), or 1,500 characters for
   * MMS.
   */
  question_text: string;
  /** How it is sent. */
  message_type?: ProjectProtocol;
  /** Media file URLs, such as the `url` of a file from `GET /media`. */
  media_urls?: string[] | null;
  /** The answers it recognizes, or null. */
  response_options?: Array<{
    /** The digit a person replies with. */
    value: number;
    /** What the answer means. */
    label: string;
    /** The later question this answer jumps to. Left out: the next one in order. */
    next_sequence?: number;
  }> | null;
  /** The later question a reply that matches no option jumps to. Null: the next one in order. */
  no_match_sequence?: number | null;
  /** Whether the question must be answered. */
  is_required?: boolean;
}

export interface TextTemplateSurvey {
  /** The first is an `intro`. A branch can only jump to a later question. */
  questions: TextTemplateSurveyQuestion[];
}

export type TextTemplateContent = TextTemplateBroadcast | TextTemplateQuestion | TextTemplateSurvey;

export interface TextTemplate {
  /** Identifies the template. */
  id: string;
  /** The organization it belongs to. */
  organization_id: string;
  /**
   * What it holds: one text (`broadcast`), one saved question (`survey_question`), or a
   * whole survey (`survey`). It never changes.
   */
  type: TextTemplateType;
  /** Name. Unique per organization and type, ignoring case. */
  name: string;
  /** A note about when to use it. */
  description: string | null;
  /** The script, in the shape its `type` takes. */
  content: TextTemplateContent;
  /** Created. */
  created_at: string;
  /** Last changed. */
  updated_at: string;
  [key: string]: unknown;
}

export interface ListTextTemplatesQuery extends CursorQuery {
  type?: TextTemplateType;
  /** Only names containing this text. Case does not matter. */
  search?: string;
  /** Defaults to the key's own organization. */
  organization_id?: string;
}

interface CreateTextTemplateBase {
  /** The organization to save it in, one your key reaches. Defaults to your key's own. */
  organization_id?: string;
  /** Name. Unique per organization and type, ignoring case. */
  name: string;
  /** A note about when to use it. */
  description?: string | null;
}

/** `type` decides the shape of `content`. */
export type CreateTextTemplateRequest = CreateTextTemplateBase &
  (
    | { type: "broadcast"; content: TextTemplateBroadcast }
    | { type: "survey_question"; content: TextTemplateQuestion }
    | { type: "survey"; content: TextTemplateSurvey }
  );

export interface UpdateTextTemplateRequest {
  /** Name. Unique per organization and type, ignoring case. */
  name?: string;
  /** A note about when to use it. */
  description?: string | null;
  /** The full content, in the shape the stored `type` takes. */
  content?: TextTemplateContent;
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

/**
 * What a contact's reply does with your message's ask. Labeled by AI a few minutes after
 * it arrives.
 */
export type ReplyReaction =
  | "yes"
  | "already_did"
  | "cannot"
  | "maybe"
  | "question"
  | "no"
  | "stop"
  | "distrust"
  | "hostile"
  | "wrong_person"
  | "comment"
  | "other";

/** The issue a reply raises. */
export type ReplyIssue =
  | "economy"
  | "cost_of_living"
  | "taxes_spending"
  | "healthcare"
  | "abortion"
  | "immigration"
  | "crime_safety"
  | "guns"
  | "education"
  | "housing"
  | "energy_environment"
  | "social_security_medicare"
  | "foreign_policy"
  | "elections_voting"
  | "civil_rights"
  | "government_trust"
  | "infrastructure"
  | "veterans"
  | "candidate_party"
  | "other";

export type ReplyLeaning =
  | "support"
  | "oppose"
  | "undecided"
  | "unclear";

export interface ConversationContact {
  phone_number?: string;
  [key: string]: unknown;
}

/** GET /conversations/{id} response. */
export interface Conversation {
  conversation_id?: string;
  project_id?: string;
  /** The API sends null when the thread has no sending number; such a thread cannot take a reply. */
  from?: string;
  to?: string;
  /**
   * 'active': open. 'inactive': closed; a reply from the contact reopens it, a
   * message you send does not. 'opted_out': the contact opted out; replies to this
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
  /** Tag names on the conversation, as in the app's inbox. */
  tags?: string[];
  /**
   * Inbound messages nobody has read. `PATCH` with `read: true` sets it to 0; reading
   * through the API does not.
   */
  unread_messages?: number;
  /**
   * What the contact's newest labeled reply does with your message's ask. The same keys
   * as `insights.reactions` in the project report. Replies are labeled by AI a few
   * minutes after they arrive; null until one is.
   */
  reply_reaction?: ReplyReaction | null;
  /**
   * The issue that reply raises, with the keys of `insights.issues`. null when it raises
   * none, or when no reply is labeled yet.
   */
  reply_issue?: ReplyIssue | null;
  /**
   * Whether that reply is positive (`support`), negative (`oppose`), `undecided` or
   * `unclear`. null when no reply is labeled yet.
   */
  reply_leaning?: ReplyLeaning | null;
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
  /**
   * What this text cost the organization it belongs to, in dollars. Null until it is
   * charged, on replies from the contact, and on older messages with no stored price.
   * Replies are charged; read what they cost in the usage reads.
   */
  cost?: number | null;
  /** The AI draft this message was sent from; null on every other message, and once the draft record is deleted. */
  draft_id?: string | null;
  [key: string]: unknown;
}

export interface ListConversationsQuery {
  /** Your key's own organization or one below it. Defaults to all of them. Any other is a 403 `ORG_ACCESS_DENIED`. */
  organization_id?: string;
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
  /** Add `project_id` when you can: a label filter over every project is the slowest form of this call. */
  reply_reaction?: ReplyReaction;
  reply_issue?: ReplyIssue;
  reply_leaning?: ReplyLeaning;
}

export interface ListConversationMessagesQuery {
  /** 1-200, default 50. */
  limit?: number;
  cursor?: string;
}

/** At least one field. A name in both tag lists is removed. */
export interface UpdateConversationRequest {
  /**
   * Tags to add. Names are case-sensitive; use your organization's inbox tag names to
   * match the app's.
   */
  add_tags?: string[];
  /** Tags to remove. */
  remove_tags?: string[];
  /**
   * Send `true` to mark every message in the conversation read. There is no way to mark
   * one unread.
   */
  read?: true;
  /**
   * `inactive` closes the conversation, `active` reopens it. A reply from the contact
   * reopens it. Closing leaves tags and the unread count as they are. On a conversation
   * whose contact opted out it is a 409 `CONTACT_OPTED_OUT` and nothing is applied.
   */
  status?: "active" | "inactive";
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
  check_only?: false;
}

/** Checks the wording of a reply and sends nothing. */
export interface CheckReplyRequest extends Omit<ReplyToConversationRequest, "check_only"> {
  check_only: true;
}

/** The answer to a reply sent with `check_only: true`. */
export interface CheckReplyResult {
  conversation_id: string;
  /**
   * What to fix before you send, or an empty list. A reply can return `public_shortener`,
   * `numeric_link`, `restricted_terms`, `spam_styling` and `unicode_characters`.
   */
  warnings: SendCheckWarning[];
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
  /** End date in YYYY-MM-DD format. Both dates are counted in full, in UTC. */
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
  /**
   * Signed sum of its usage lines only, in dollars: what this initiator spent. Payments
   * and adjustments are left out.
   */
  usageAmount?: number;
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
  /** Signed sum of usage only over every initiator, in dollars: charges less their refunds. */
  usageAmount?: number;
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
// Balance, ledger and invoices. Amounts are US dollars as decimal strings.
// ---------------------------------------------------------------------------

export interface GetBalanceQuery {
  /** A sub-organization to read. Defaults to your key's own organization. */
  organization_id?: string;
}

export interface AutoRecharge {
  enabled: boolean;
  /** The card is charged when the balance falls below this; null when never set. */
  threshold: string | null;
  /** The balance a recharge brings you back up to; null when never set. */
  target: string | null;
}

export interface PaymentMethod {
  /** The card network, such as `visa`. */
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  /** The card that `addFunds` and auto-recharge charge. */
  is_default: boolean;
}

export interface Balance {
  organization_id: string;
  /** The prepaid balance; negative when a credit limit is in use. */
  balance: string;
  /** How far below zero the balance may go. */
  credit_limit: string;
  /** What a new send or purchase is checked against. */
  available: string;
  currency: "USD";
  auto_recharge: AutoRecharge;
  /** Null when the cards could not be read just now, which is not the same as none saved. */
  payment_methods: PaymentMethod[] | null;
  [key: string]: unknown;
}

export interface UpdateBalanceRequest {
  /** Send only what you are changing. */
  auto_recharge: {
    enabled?: boolean;
    /** Charge the card when the balance falls below this many dollars. */
    threshold?: number;
    /** Top up to this many dollars; at least 50 above `threshold`. */
    target?: number;
  };
}

export interface AddFundsRequest {
  /** US dollars to add, 5 to 50,000, in whole cents. */
  amount: number;
}

export interface FundsPayment {
  organization_id: string;
  amount: string;
  currency: "USD";
  /** `processing`: the outcome is not known yet; do not send it again under a new key. */
  status: "charged" | "processing";
  [key: string]: unknown;
}

export type LedgerEntryType = "usage" | "payment" | "refund" | "adjustment";

export interface LedgerEntry {
  /** Never changes, including while an entry for today is still growing. */
  id: string;
  type: LedgerEntryType;
  /** Signed: negative takes from the balance. Can have more than two decimals. */
  amount: string;
  currency: "USD";
  /** In words; the wording can change, so use `type` and `product_code` in code. */
  description: string;
  /** As in `listPrices`; null when the entry is not for a product. */
  product_code: string | null;
  /** For texts and lookups, added up per day, the start of that UTC day. */
  created_at: string;
  /** On a payment, a PDF receipt link that works for five minutes; treat it as a secret. */
  receipt_url: string | null;
  [key: string]: unknown;
}

export interface ListLedgerEntriesQuery {
  organization_id?: string;
  type?: LedgerEntryType;
  /** First UTC day, `YYYY-MM-DD`, included. Defaults to 29 days before `to`. */
  from?: string;
  /** Last UTC day, `YYYY-MM-DD`, included. Defaults to today. */
  to?: string;
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`; it remembers `from` and `to`. */
  cursor?: string;
}

/** One closed month of an organization's ledger. */
export interface Invoice {
  invoice_number: string;
  /** The month, `YYYY-MM`. */
  period: string;
  period_start: string;
  period_end: string;
  currency: "USD";
  opening_balance: string;
  /** Charges in the month, as a positive amount. */
  usage: string;
  payments: string;
  /** Refunds and adjustments. */
  credits: string;
  closing_balance: string;
  /** A PDF link that works for five minutes; treat it as a secret. Null until made. */
  download_url: string | null;
  [key: string]: unknown;
}

export interface ListInvoicesQuery {
  organization_id?: string;
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

/** What one organization pays for one product. */
export interface Price {
  /**
   * The price's own name, unique in the list, such as `brand_10dlc`. New products add
   * keys, so ignore one you do not know.
   */
  key: string;
  /**
   * The code the charge carries, the same as `productCode` in `GET /ledger/usage`.
   * Several prices can share one: `sms_outbound` is the code on every channel. Null for
   * voter records, which are paid by card and never appear in the ledger.
   */
  product_code: string | null;
  /** The messaging channel the price is for; null when the product is not tied to one. */
  channel: "10dlc" | "toll-free" | "short-code" | null;
  /**
   * What one `unit_price` buys. An SMS you send is billed per `segment`: a text over 160
   * characters, or over 70 with emoji or other special characters, is more than one. An
   * MMS is one `message` whatever its length.
   */
  unit: "segment" | "message" | "email" | "number" | "month" | "one_time" | "draft" | "analysis" | "record" | "thousand_impressions";
  /**
   * Dollars per `unit`, with up to six decimals. With `volume_tiers`, the price of the
   * next unit this month.
   */
  unit_price: number;
  currency: "USD";
  /**
   * Volume prices, or null when the price is flat. Each unit is billed at the tier its
   * place in the calendar month (UTC) falls in; reaching a tier never reprices earlier
   * units. The count starts again each month and includes sub-organizations' usage.
   */
  volume_tiers: Array<{
    /** Units already billed this month when the tier begins. The first tier begins at 0. */
    min_units: number;
    /** Dollars per unit in this tier. */
    unit_price: number;
  }> | null;
  [key: string]: unknown;
}

export interface ListPricesQuery extends CursorQuery {
  /** Defaults to the key's own organization. */
  organization_id?: string;
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export type ExportType =
  | "project_results"
  | "ledger"
  | "email_recipients";

/**
 * `data_export` is every person texted with delivery and replies; `responses` is one row
 * per reply; `survey_responses` is one row per person with an answer per question;
 * `link_clicks` is one row per click.
 */
export type ProjectExportFile =
  | "data_export"
  | "responses"
  | "survey_responses"
  | "link_clicks";

export type ExportStatus =
  | "processing"
  | "completed"
  | "failed"
  | "expired";

export interface Export {
  /** Identifies the export. */
  id: string;
  /** The organization the data belongs to. */
  organization_id: string;
  /** What was exported. */
  type: ExportType;
  /** Which file of a project it is. Null unless `type` is `project_results`. */
  file: ProjectExportFile | null;
  /** The project, on a `project_results` export. */
  project_id: string | null;
  /** The email campaign, on an `email_recipients` export. */
  email_campaign_id: string | null;
  /** First day covered (UTC), on a `ledger` export. */
  from: string | null;
  /** Last day covered (UTC), on a `ledger` export. */
  to: string | null;
  /**
   * `processing` while the file is being built, `completed` when it can be downloaded,
   * `failed` when it could not be built, `expired` when the file is no longer kept.
   */
  status: ExportStatus;
  /** Why it failed or expired. Null otherwise. */
  status_reason: string | null;
  /** When it reached this status. */
  status_updated_at: string;
  /** Name of the CSV file. */
  file_name: string;
  /** Size in bytes. Null until the file is built. */
  file_size: number | null;
  /** Requested. */
  created_at: string;
  /**
   * When the file is deleted, 90 days after the request. Null for a project's copy of
   * record, which is kept for years.
   */
  expires_at: string | null;
  /**
   * A link to the CSV that works for five minutes and needs no API key, so treat it as a
   * secret. Set only by `GET /exports/{id}` on a `completed` export; read again for a
   * new link.
   */
  download_url: string | null;
  /** When `download_url` stops working. */
  download_url_expires_at: string | null;
  [key: string]: unknown;
}

export interface ListExportsQuery extends CursorQuery {
  type?: ExportType;
  organization_id?: string;
}

export interface CreateProjectResultsExportRequest {
  type: "project_results";
  /** The project, in any organization your key reaches. */
  project_id: string;
  file?: ProjectExportFile;
}

/** At most 365 days. */
export interface CreateLedgerExportRequest {
  type: "ledger";
  /** Whose ledger, an organization your key reaches. Defaults to your key's own. */
  organization_id?: string;
  /** First day, `YYYY-MM-DD` in UTC. Defaults to 29 days before `to`. */
  from?: string;
  /** Last day, `YYYY-MM-DD` in UTC. Defaults to today. */
  to?: string;
}

export interface CreateEmailRecipientsExportRequest {
  type: "email_recipients";
  /** The email campaign, in any organization your key reaches. */
  email_campaign_id: string;
}

export type CreateExportRequest =
  | CreateProjectResultsExportRequest
  | CreateLedgerExportRequest
  | CreateEmailRecipientsExportRequest;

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
  /**
   * What the record is for: `dkim_1`, `dkim_2`, `dkim_3`, `mail_from_cname`,
   * `mail_from_mx`, `mail_from_spf`, `dmarc`, `postmaster_txt`, or `ownership_txt`.
   */
  key?: string;
  /** The part of sending the record supports. */
  capability?: "sending" | "alignment" | "postmaster";
  /** Full host name to create the record at. */
  host?: string;
  /** `MX` records only. */
  priority?: number;
  /** `false` when sending does not depend on the record. */
  required?: boolean;
  /** Where the value comes from. Informational. */
  source?: string;
  /** Always `customer`. */
  written_by?: string;
  /** When a DNS check first saw the record. */
  verified_at?: string | null;
  /** When the part of sending it supports was confirmed with the record in place. */
  confirmed_at?: string | null;
  /** The check that confirmed it. */
  confirmed_by?: string | null;
  /**
   * What public DNS returned instead of `value` at the last check. Null when the record
   * matches or nothing was found.
   */
  observed_value?: string | null;
  /** `true` when a record that was verified has since changed or disappeared. */
  drifted?: boolean;
  /**
   * For a record public DNS does not show yet: `propagating` when your own name servers
   * already serve it, `wrong` when they serve a different value. Absent before the first
   * check.
   */
  propagation?: "propagating" | "wrong" | null;
  /** What your own name servers returned at the last check. Absent before the first check. */
  observed_at_authority?: string | null;
  /** Checks in a row that did not find the record. Absent before the first check. */
  miss_count?: number;
  /** On a `dmarc` CNAME only: the DMARC policy we publish at its target. */
  hosted_value?: string | null;
  [key: string]: unknown;
}

export interface EmailDomain {
  id: string;
  domain: string;
  status: "pending" | "pending_records" | "verifying" | "active" | "failed";
  dns_records?: EmailDnsRecord[];
  verification?: Record<string, string | null>;
  error_message?: string | null;
  last_checked_at?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface ListEmailDomainsQuery extends EmailPageQuery {
  organization_id?: string;
  search?: string;
}

// ---------------------------------------------------------------------------
// Webhook endpoints
// ---------------------------------------------------------------------------

/** An outbound webhook endpoint. No read returns the signing secret. */
export interface WebhookEndpoint {
  id: string;
  /** The organization whose events it receives. */
  organization_id?: string;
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
   * "consecutive_failures" (deliveries kept failing for 3 days, over at least 3
   * events, with no successful delivery).
   * Null otherwise, and cleared when the endpoint is re-enabled.
   */
  disabled_reason: 'consecutive_failures' | null;
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  delivery_id: string;
  /** The event, such as `message.replied`. */
  event_type: string;
  /** The event's `data.id`, as your endpoint received it. */
  event_id: string;
  /** `pending`: not delivered yet, and tried again. `failed`: given up on. */
  status: "pending" | "delivered" | "failed";
  /** The status code your endpoint answered with; null when it did not answer. */
  http_status: number | null;
  /** What your endpoint answered, or why it was not reached, cut to 500 characters. Null once delivered. */
  error: string | null;
  /** Tries so far. */
  attempts: number;
  created_at: string;
  delivered_at: string | null;
  /** When it was given up on. */
  failed_at: string | null;
  /** When the next try is due; null when none is. */
  next_attempt_at: string | null;
}

/** What `getWebhookEndpoint` returns. */
export interface WebhookEndpointWithDeliveries extends WebhookEndpoint {
  /** Up to 100 from the last 7 days, newest first. Only with `deliveries`. */
  recent_deliveries?: WebhookDelivery[];
}

export interface GetWebhookEndpointQuery {
  /** Adds `recent_deliveries`: every recent delivery, or only the failed ones. */
  deliveries?: "all" | "failed";
}

export interface ListWebhookEndpointsQuery {
  /** Rows per page, 1-200. Defaults to 50. */
  limit?: number;
  /** Cursor from the previous page's `next_cursor`. */
  cursor?: string;
  organization_id?: string;
}

/** Every event a webhook endpoint can subscribe to. */
export type WebhookEventType =
  | "message.sent"
  | "message.delivered"
  | "message.failed"
  | "message.replied"
  | "link.clicked"
  | "email.delivered"
  | "email.bounced"
  | "email.complained"
  | "email.unsubscribed"
  | "email.clicked"
  | "email.replied"
  | "email.sent"
  | "email.failed"
  | "email.opened"
  | "contact_list.analyzed"
  | "draft.status_changed"
  | "conversation.status_changed"
  | "brand.status_changed"
  | "campaign.status_changed"
  | "campaign_verify_request.status_changed"
  | "toll_free_verification.status_changed"
  | "export.status_changed"
  | "contact_list.status_changed";

export interface CreateWebhookEndpointRequest {
  /**
   * Your label for the endpoint. Unique among the organization's endpoints; a deleted
   * endpoint's name can be used again.
   */
  name: string;
  /**
   * Where events are sent. Must use `https`, hold no username or password, and be a
   * public host: a private, loopback or internal address is refused.
   */
  url: string;
  /** Defaults to `message.sent`, `message.delivered` and `message.failed`. */
  event_types?: WebhookEventType[];
  /** Whether events are delivered to this endpoint. */
  enabled?: boolean;
  /** The sub-organization the endpoint is for. Defaults to your key's own organization. */
  organization_id?: string;
}

/** Send only the fields to change; `event_types` replaces the whole list. */
export interface UpdateWebhookEndpointRequest {
  /**
   * Your label for the endpoint. Unique among the organization's endpoints; a deleted
   * endpoint's name can be used again.
   */
  name?: string;
  /**
   * Where events are sent. Must use `https`, hold no username or password, and be a
   * public host: a private, loopback or internal address is refused.
   */
  url?: string;
  event_types?: WebhookEventType[];
  /** Whether events are delivered to this endpoint. */
  enabled?: boolean;
}

/** The create response: the only one that carries the signing secret. */
export interface WebhookEndpointWithSecret extends WebhookEndpoint {
  /** The signing secret. Shown only in this response: store it now. */
  secret: string;
}

export interface WebhookEndpointSecret {
  /** Webhook endpoint ID. */
  id: string;
  /** The signing secret. Shown only in this response: store it now. */
  secret: string;
}

export interface TestWebhookEndpointResult {
  /** The endpoint the event is sent to. */
  endpoint_id: string;
  /** ID of this delivery, for support requests. */
  delivery_id: string;
  /** Always `queued`: the event has not been sent yet. */
  status: "queued";
  [key: string]: unknown;
}

export interface ListEmailSendersQuery {
  organization_id?: string;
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
  status: "draft" | "pending" | "active" | "paused";
  physical_address?: string | null;
  disclaimer?: string | null;
  disclaimer_required?: boolean;
  /** The API sends null when it was not answered. */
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
  /** A sub-organization to read. Defaults to your key's own organization. Any other is a 403 `ORG_ACCESS_DENIED`. */
  organization_id?: string;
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
  /**
   * Addresses already suppressed for a reason this call did not replace: an entry made by
   * hand never replaces an unsubscribe, a complaint or a bounce. They stay suppressed.
   */
  already_suppressed: Array<{
    email: string;
    /** The reason on record. */
    reason: string;
  }>;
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
  /** The API sends null for a dashboard draft with no sender chosen yet. */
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
  tracking_domain?: {
    id: string;
    domain: string;
    status: string;
    /** True while the domain keeps failing its DNS check. */
    check_failed?: boolean;
  } | null;
  /**
   * Returned by the single-campaign read: why this campaign will not schedule
   * yet. The API sends plain strings such as `test_send`, not objects.
   */
  blocked?: Array<{ code: string; message: string }>;
  require_approval?: boolean;
  approval_status?: EmailCampaignApprovalStatus;
  /** ISO 8601 date-time of the last accepted test send, or null. */
  last_tested_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  /** The segment the campaign sends to, when one of `list_ids` is a segment; otherwise null. */
  segment_id?: string | null;
  /** Who approved the campaign; null until `approval_status` is `approved`. */
  approved_by?: ApprovedBy | null;
  /** Returned by `scheduleEmailCampaign`: things to look at that did not stop the schedule. */
  warnings?: EmailCampaignScheduleWarning[];
  [key: string]: unknown;
}

export interface EmailCampaignScheduleWarning {
  /** Stable code. `test_send_missing`: there is no test send of the current content. */
  code: string;
  /** What is wrong. */
  message: string;
  /** What to do about it. */
  fix: string;
}

export interface ListEmailCampaignsQuery extends EmailPageQuery {
  organization_id?: string;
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
  /** The email's campaign name. */
  name?: string;
  /** The email's own campaign status. */
  status?: string;
  /** When the email is scheduled to start. */
  scheduled_at?: string | null;
  /** When the email was last test sent. */
  last_tested_at?: string | null;
  /**
   * When the email's content or audience last changed. A test send older than this is
   * out of date.
   */
  content_updated_at?: string;
  /** The email's own approval status. */
  approval_status?: "not_required" | "pending" | "approved";
  /** People in the email's audience. */
  audience_count?: number;
  /** People waiting to be sent the email. */
  queued_count?: number;
  /** Emails sent. */
  sent_count?: number;
  /** Emails delivered. */
  delivered_count?: number;
  /** Emails opened (approximate). */
  opened_count?: number;
  /** Emails with a tracked link clicked. */
  clicked_count?: number;
  /** Emails that bounced. */
  bounced_count?: number;
  /** Emails replied to. */
  replied_count?: number;
  /** People who unsubscribed from the email. */
  unsubscribed_count?: number;
  /** People whose follow-ups ended after this email. */
  exited_count?: number;
  /** Dollars charged for the email so far, as a decimal string. */
  actual_cost?: string;
  [key: string]: unknown;
}

/** The sequence a campaign belongs to; returned by `getEmailCampaign` only, `null` for a broadcast with no follow-ups. */
export interface EmailCampaignSequence {
  /** The sequence's id: the first email's campaign id. */
  id?: string;
  /** This campaign's own place in the sequence. */
  position?: number;
  /** A reply ends that person's follow-ups. */
  stop_on_reply?: boolean;
  /** A click on a tracked link ends that person's follow-ups. */
  stop_on_click?: boolean;
  /** Follow-ups are sent as replies in the first email's thread. */
  thread_replies?: boolean;
  /**
   * True when the first email has a trigger, so each person moves through the steps on
   * their own clock.
   */
  triggered?: boolean;
  /**
   * People still in the sequence: for a broadcast, those the first email was delivered
   * to who have not left since; for a triggered campaign, those queued for a follow-up.
   */
  remaining?: number;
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
  /** Up to 200 KB (UTF-8). */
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
  /** A segment to send to, beside `list_ids` and `tag_ids`. It counts as a list. Not accepted with a `trigger`. */
  segment_id?: string;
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

export interface EmailCampaignStatsTiles {
  /** People in the audience. */
  audience?: number;
  /** People waiting to be sent to. */
  queued?: number;
  /** Emails sent. */
  sent?: number;
  /** Emails delivered. */
  delivered?: number;
  /** Emails that bounced. */
  bounced?: number;
  /** Spam complaints. */
  complained?: number;
  /** People who unsubscribed. */
  unsubscribed?: number;
  /** Emails replied to. */
  replied?: number;
  /** Emails opened (approximate). */
  opened?: number;
  /** Emails with a tracked link clicked. */
  clicked?: number;
  /** Emails that could not be sent. */
  failed?: number;
  /** People skipped because they are suppressed or opted out. */
  suppressed?: number;
  /** Emails the recipient's provider asked to try again later. */
  deferred?: number;
  /** People held by the organization's frequency cap. */
  heldFrequencyCap?: number;
  /** Test emails sent. */
  testSent?: number;
  /** Test emails delivered. */
  testDelivered?: number;
  /** delivered / sent, from 0 to 1. Every rate is null while its denominator is 0. */
  deliveryRate?: number | null;
  /** bounced / sent. */
  bounceRate?: number | null;
  /** complained / sends to providers that report complaints. */
  complaintRate?: number | null;
  /** unsubscribed / delivered. */
  unsubscribeRate?: number | null;
  /** replied / delivered. */
  replyRate?: number | null;
  /** opened / delivered. */
  openRate?: number | null;
  /** clicked / delivered. */
  clickRate?: number | null;
  /** clicked / opened. */
  clickToOpenRate?: number | null;
  /** Always true: some mail apps load the tracking pixel without a person opening the email. */
  opensApproximate?: boolean;
  /** Dollars per email, once the campaign has a price. */
  unitPrice?: number | null;
  /** Dollars estimated when the campaign was submitted. */
  estimatedCost?: number | null;
  /** Dollars charged so far. */
  actualCost?: number;
  /** Dollars charged per 1,000 emails sent. */
  costPerThousandSent?: number | null;
  [key: string]: unknown;
}

export interface EmailCampaignStats {
  campaign_id: string;
  status: string;
  tiles?: EmailCampaignStatsTiles;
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
  id?: string;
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

export interface EmailTemplateLintFinding {
  code?: string;
  message?: string;
  [key: string]: unknown;
}

/**
 * Deliverability and compliance findings for the saved HTML, in the same shape
 * the dashboard renders. Typed loosely because the rule set grows without a
 * version bump; read `errors` and `warnings` and show the rest verbatim.
 */
export interface EmailTemplateLint {
  errors?: EmailTemplateLintFinding[];
  warnings?: EmailTemplateLintFinding[];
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
  organization_id?: string;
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
    /** 1 character to 200 KB (UTF-8). Link to hosted images instead of embedding them. */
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

export interface CreateEmailDomainRequest {
  /** The domain, without `https://` or a path. */
  domain: string;
  /** The sub-organization the domain is for. Defaults to your key's own organization. */
  organization_id?: string;
}

export interface CreateEmailSenderRequest {
  /** The email domain to send from. It does not have to be verified yet. */
  email_domain_id: string;
  /** The part of the From address before the `@`. It cannot be changed later. */
  from_local_part: string;
  /** The name recipients see. */
  from_name: string;
  /** Where replies go. */
  reply_to: string;
  /**
   * Postal address shown in the footer of every message. Needed before the sender can be
   * active.
   */
  physical_address?: string | null;
  /**
   * Paid-for-by disclaimer text. Needed before the sender can be active, unless
   * `disclaimer_required` is `false`.
   */
  disclaimer?: string | null;
  /**
   * Whether this sender's mail needs a paid-for-by disclaimer. When omitted on create it
   * is `true` if the organization has a verified Campaign Verify record.
   */
  disclaimer_required?: boolean;
  /**
   * Whether a candidate or their committee authorized this sender's mail. Null when not
   * answered.
   */
  authorized_by_candidate?: boolean | null;
  /** The sub-organization the sender is for. Defaults to your key's own organization. */
  organization_id?: string;
}

/** Send only the fields to change. `status` is sent on its own. */
export interface UpdateEmailSenderRequest {
  /** The name recipients see. */
  from_name?: string;
  /** Where replies go. */
  reply_to?: string;
  /**
   * Postal address shown in the footer of every message. Needed before the sender can be
   * active.
   */
  physical_address?: string | null;
  /**
   * Paid-for-by disclaimer text. Needed before the sender can be active, unless
   * `disclaimer_required` is `false`.
   */
  disclaimer?: string | null;
  /**
   * Whether this sender's mail needs a paid-for-by disclaimer. When omitted on create it
   * is `true` if the organization has a verified Campaign Verify record.
   */
  disclaimer_required?: boolean;
  /**
   * Whether a candidate or their committee authorized this sender's mail. Null when not
   * answered.
   */
  authorized_by_candidate?: boolean | null;
  /** Turn the sender on or off. Sent without any other field. */
  status?: "active" | "paused";
}

export type UpdateEmailSequenceStepRequest = CreateEmailSequenceStepRequest & {
  /** Keeps and updates that step; a step without one is added. */
  id?: string;
};

/** Send only the fields to change. A change to the message, sender or audience needs a new test send. */
export interface UpdateEmailCampaignRequest
  extends Partial<Omit<CreateEmailCampaignRequest, "sequence" | "source_code" | "preheader" | "segment_id">> {
  preheader?: string | null;
  source_code?: string | null;
  /** The segment to send to, in place of the current one. Null removes it. */
  segment_id?: string | null;
  /**
   * The follow-ups, replacing the whole list: a step left out is deleted, and
   * null removes every follow-up. Accepted on the first email only.
   */
  sequence?: (Omit<CreateEmailSequenceRequest, "steps"> & { steps: UpdateEmailSequenceStepRequest[] }) | null;
}

/** The latest outcome. `not_sent`: in the audience, never sent an email. */
export type EmailRecipientStatus =
  | "queued"
  | "sent"
  | "deferred"
  | "delivered"
  | "bounced"
  | "complained"
  | "rejected"
  | "failed"
  | "suppressed"
  | "not_sent";

export interface EmailCampaignRecipient {
  /** The email's ID; null when `status` is `not_sent`. */
  id: string | null;
  /** The recipient's address. */
  email: string;
  status: EmailRecipientStatus;
  /** Why the person was not sent to. Null unless `status` is `not_sent`. */
  not_sent_reason: string | null;
  /** `Permanent`, `Transient` or `Undetermined`; null unless it bounced. */
  bounce_type: string | null;
  /** The kind of bounce, such as `General`; null unless it bounced. */
  bounce_subtype: string | null;
  /** When it was sent. */
  sent_at: string | null;
  /** When it was delivered. */
  delivered_at: string | null;
  /** When it was first opened (approximate). */
  opened_at: string | null;
  /** When a tracked link was first clicked. */
  first_clicked_at: string | null;
  /** When the recipient replied. */
  replied_at: string | null;
  /** When the recipient unsubscribed. */
  unsubscribed_at: string | null;
  [key: string]: unknown;
}

export interface ListEmailCampaignRecipientsQuery extends CursorQuery {
  /** A cursor belongs to the status it was read with. */
  status?: EmailRecipientStatus;
}

export interface EmailTestSendResult {
  /** The campaign or template tested. */
  id: string;
  /** Addresses the test went to; on a sequence, once for each email. */
  sent: string[];
  failed: Array<{
    email: string;
    /**
     * Always `not_accepted`: the email was refused. Check the address and your sending
     * domain.
     */
    reason: "not_accepted";
  }>;
  skipped: Array<{
    email: string;
    /** Always `suppressed`. */
    reason: "suppressed";
  }>;
  /** Dollars charged. */
  cost: number;
  [key: string]: unknown;
}

export interface EmailCampaignTestSendResult extends EmailTestSendResult {
  /** The campaign's status after the test. */
  status: string;
  /** When the campaign was last tested. */
  last_tested_at: string | null;
}

export interface TestEmailCampaignRequest {
  /** 1 to 5 addresses. */
  to: string[];
}

export interface TestEmailTemplateRequest {
  /** 1 to 5 addresses. */
  to: string[];
  /** The sender to send from. */
  sender_identity_id: string;
}

/**
 * Test and seed sends are left out of every figure except `test_sent` and
 * `test_delivered`. Rates are fractions from 0 to 1, null when there is nothing to
 * divide by.
 */
export interface EmailCampaignReportTotals {
  /** People in the audience. */
  audience: number;
  /** Waiting to be sent. */
  queued: number;
  /** Emails sent. */
  sent: number;
  /** Emails accepted by the recipient's mail server. */
  delivered: number;
  /** Emails that bounced. */
  bounced: number;
  /** Recipients who marked it as spam. Gmail does not report these. */
  complained: number;
  /** Recipients who unsubscribed. */
  unsubscribed: number;
  /** Recipients who replied. */
  replied: number;
  /** Emails opened (approximate). */
  opened: number;
  /** Emails with a tracked link clicked. */
  clicked: number;
  /** Emails that could not be sent. */
  failed: number;
  /** Addresses skipped because they are suppressed. */
  suppressed: number;
  /** Emails delayed by the recipient's mail server. */
  deferred: number;
  /** People skipped by the frequency cap. */
  held_frequency_cap: number;
  /** Test sends. */
  test_sent: number;
  /** Test sends delivered. */
  test_delivered: number;
  /** `delivered` over `sent`. */
  delivery_rate: number | null;
  /** `bounced` over `sent`. */
  bounce_rate: number | null;
  /** `complained` over emails sent to providers that report complaints. */
  complaint_rate: number | null;
  /** `unsubscribed` over `delivered`. */
  unsubscribe_rate: number | null;
  /** `replied` over `delivered`. */
  reply_rate: number | null;
  /** `opened` over `delivered` (approximate). */
  open_rate: number | null;
  /** `clicked` over `delivered`. */
  click_rate: number | null;
  /** `clicked` over `opened`. */
  click_to_open_rate: number | null;
  /** Always true: mail apps that preload images are counted as opens. */
  opens_approximate: boolean;
  /** Dollars per email. */
  unit_price: number | null;
  /** Dollars estimated when the campaign was checked. */
  estimated_cost: number | null;
  /** Dollars charged so far. */
  actual_cost: number;
  /** Dollars per thousand emails sent. */
  cost_per_thousand_sent: number | null;
  [key: string]: unknown;
}

export interface EmailCampaignReport {
  /** Campaign ID. */
  campaign_id: string;
  /** The campaign's status. */
  status: string;
  /** When it started sending. */
  started_at: string | null;
  /** When it finished. */
  completed_at: string | null;
  totals: EmailCampaignReportTotals;
  /** Each tracked link. Only with `sections=links`. */
  links?: Array<{
    /** Link ID. */
    id: string;
    /** Destination. */
    url: string;
    /** A name for the link. No link is given one today, so it is null: use `url`. */
    label: string | null;
    is_donation_link: boolean;
    /** Every click. */
    clicks: number;
    /** Recipients who clicked. */
    unique_clicks: number;
  }>;
  /** Bounces by type, largest first. Only with `sections=bounces`. */
  bounces?: Array<{
    /** `Permanent`, `Transient` or `Undetermined`. */
    type: string | null;
    /** The kind of bounce, such as `General` or `MailboxFull`. */
    subtype: string | null;
    /** Emails. */
    count: number;
  }>;
  /**
   * Mailbox providers with at least one spam complaint. Gmail does not report
   * complaints, so it is never listed. Only with `sections=complaints`.
   */
  complaints?: Array<{
    /** The mailbox provider. */
    provider: string | null;
    /** Recipients who complained. */
    complaints: number;
    /** Emails to that provider. */
    recipients: number;
    /** `complaints` over `recipients`. */
    rate: number | null;
  }>;
  /** Emails by the hour they were sent, oldest first. Only with `sections=timeline`. */
  timeline?: Array<{
    /** Start of the hour, UTC. */
    hour: string;
    /** Emails sent in the hour. */
    sent: number;
    /** Of those, delivered. */
    delivered: number;
    /** Of those, opened (approximate). */
    opened: number;
    /** Of those, clicked. */
    clicked: number;
  }>;
  [key: string]: unknown;
}

export interface GetEmailCampaignReportQuery {
  /** Comma-separated: `links`, `bounces`, `complaints`, `timeline`. Without it, only `totals`. */
  sections?: string;
}

/** Send only the fields to change; `content` replaces the whole stored body. */
export interface UpdateEmailTemplateRequest extends Partial<Omit<CreateEmailTemplateRequest, "description">> {
  description?: string | null;
}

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
  /** Comma-separated: `insights`, `variants`, `links`, `timeline`, `errors`. Defaults to `insights,variants`. */
  sections?: string;
}

/** Clicks on the project's tracked links. Only with `sections=links`. */
export interface ProjectReportLinks {
  /** Clicks on tracked links. */
  total_clicks: number;
  /** Different devices that clicked. */
  unique_clicks: number;
  /** `total_clicks` less `unique_clicks`. */
  repeat_clicks: number;
  /** `unique_clicks` as a percent of messages sent, 0 to 100. */
  click_through_rate: number;
  /** Messages whose link was shared. */
  share_count: number;
  /** `share_count` as a percent of messages sent, 0 to 100. */
  share_rate: number;
  /** The five most clicked destinations. */
  destinations: Array<{
    /** Where the link goes. */
    destination_url: string;
    /** Clicks. */
    total_clicks: number;
    /** First clicks. */
    unique_clicks: number;
  }>;
  /** Clicks by day, oldest first. */
  timeline: Array<{
    /** Start of the day, UTC. */
    day: string;
    /** Clicks that day. */
    clicks: number;
    /**
     * Different devices that clicked that day. Do not add these up: one device can click
     * on two days.
     */
    unique_clicks: number;
  }>;
  /**
   * True once the project is over 180 days old: `destinations` and `timeline` are then
   * empty because the click records were archived.
   */
  details_archived: boolean;
  [key: string]: unknown;
}

export interface ProjectReportHour {
  /** Start of the hour, UTC. */
  hour: string;
  /** Messages sent in the hour, failed ones included. */
  sent: number;
  /** Of those, delivered. */
  delivered: number;
  /** Of those, failed. */
  failed: number;
  /** Replies received in the hour. */
  replies: number;
}

/** Why messages failed, by delivery error code. */
export interface ProjectReportErrors {
  /** Messages that failed. */
  total_failed: number;
  codes: Array<{
    /** The delivery error code, as in `error_code` on a message. */
    code: string;
    /** Its short name, for showing to people. */
    label: string;
    description: string;
    /** The kind of failure. */
    category: string;
    /** Messages that failed with it. */
    count: number;
    /** Its share of the failed messages, 0 to 100. */
    percentage: number;
  }>;
  /** Failed messages with a code that is not in the list of known codes. */
  unknown_code_count: number;
}

export interface ProjectReport {
  project_id: string;
  /** What people replied, by reaction and by issue. */
  insights?: ProjectReplyTopics & { pending: number };
  /** Null when the project has one message. */
  variants?: ProjectVariantStats[] | null;
  /** Clicks on tracked links. Only with `sections` naming `links`. */
  links?: ProjectReportLinks;
  /**
   * Messages by the hour over the last 180 days, oldest first; null once the project
   * finished, or sent its last text, more than 180 days ago. Only with `sections` naming
   * `timeline`.
   */
  timeline?: ProjectReportHour[] | null;
  /**
   * Null when the project had failures but the messages that say why are archived with no
   * saved summary. Only with `sections` naming `errors`.
   */
  errors?: ProjectReportErrors | null;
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

export interface EmailTemplateGenerationRequest {
  kind: 'email_template';
  /** What the email is for and what it should say, 10 to 4,000 characters. */
  brief: string;
  /** Six-digit hex colors; leave out for a neutral design. */
  brand_colors?: {
    primary?: string;
    secondary?: string;
    /** Buttons and links. */
    accent?: string;
  };
  /** An email to revise, at most 48 KB; `brief` then says what to change. */
  source_html?: string;
  /** Who pays, and whose email this is. Defaults to the key's organization. */
  organization_id?: string;
}

export interface ReportSummaryGenerationRequest {
  kind: 'report_summary';
  /** A project that has sent. */
  project_id: string;
}

export type CreateGenerationRequest =
  | BroadcastGenerationRequest
  | EmailTemplateGenerationRequest
  | ReportSummaryGenerationRequest;

export interface BroadcastGenerationResult {
  kind: 'broadcast';
  variants: Array<{
    message_text: string;
    segments: number;
    warnings: Array<{ code: string; severity: 'high' | 'medium' | 'low'; message: string }>;
  }>;
}

export interface EmailTemplateGenerationResult {
  kind: 'email_template';
  subject: string;
  /** The preview text beside the subject in the inbox. */
  preheader: string | null;
  /** A full HTML document; send it as `content.html` to `createEmailTemplate`. */
  html: string;
}

export interface ReportSummaryGenerationResult {
  kind: 'report_summary';
  summary: string;
  generated_at: string;
}

export type GenerationResult =
  | BroadcastGenerationResult
  | EmailTemplateGenerationResult
  | ReportSummaryGenerationResult;

// ---------------------------------------------------------------------------
// Status webhooks (opt-in per endpoint). Never message text.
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

/** The object `getBrand` returns. */
export interface BrandStatusChangedPayload {
  brand: BrandDetail;
}

/** The object `getCampaign` returns. Check `sendable` before you send: it can turn true later without another event. */
export interface CampaignStatusChangedPayload {
  campaign: Campaign;
}

/** The object `getCampaignVerifyRequest` returns, without `tokens`. */
export interface CampaignVerifyRequestStatusChangedPayload {
  campaign_verify_request: Omit<CampaignVerifyRequest, "tokens">;
}

/** The object `getTollFreeVerification` returns. */
export interface TollFreeVerificationStatusChangedPayload {
  toll_free_verification: TollFreeVerificationDetail;
}

/**
 * The export as it now stands. `download_url` and `download_url_expires_at` are
 * always null here: call `getExport` for a link. `contact` is null.
 */
export interface ExportStatusChangedPayload {
  export: Export;
}

export type ExportStatusChangedEvent = WebhookEvent<'export.status_changed', ExportStatusChangedPayload>;

/** Sent when the import of a contact list's phone numbers ends. `contact` is null. */
export interface ContactListStatusChangedPayload {
  list_id: string;
  name: string;
  status: 'ready' | 'failed';
  /** Why it failed; null when `ready`. */
  status_reason: string | null;
  /** The `import` section `getContactList` returns. */
  import: ContactListImportSection;
}

export type ContactListStatusChangedEvent = WebhookEvent<
  'contact_list.status_changed',
  ContactListStatusChangedPayload
>;

export type BrandStatusChangedEvent = WebhookEvent<'brand.status_changed', BrandStatusChangedPayload>;

export type CampaignStatusChangedEvent = WebhookEvent<'campaign.status_changed', CampaignStatusChangedPayload>;

export type CampaignVerifyRequestStatusChangedEvent = WebhookEvent<
  'campaign_verify_request.status_changed',
  CampaignVerifyRequestStatusChangedPayload
>;

export type TollFreeVerificationStatusChangedEvent = WebhookEvent<
  'toll_free_verification.status_changed',
  TollFreeVerificationStatusChangedPayload
>;

/** POST /signups. None of the names may contain a link invisible format characters or line separators. */
export interface StartSignupRequest {
  /** The person who will own the account. They must be able to read this inbox. */
  email: string;
  /** Up to 100 characters. */
  organization_name: string;
  first_name: string;
  last_name: string;
  website?: string;
  /** Up to 60 characters. What to call the agent in the email and on the page the person opens. Not the platform's name. */
  agent_name?: string;
}

export interface StartedSignup {
  /** Also the id of the new organization. */
  id: string;
  /** Reads this sign-up. Shown once. */
  secret: string;
  /**
   * `XXXX-XXXX`. Show it to the person: they type it on the page the email opens, and it is
   * not in the email. Five wrong codes end the sign-up; start again. Shown once.
   */
  user_code: string;
  status: 'pending_confirmation';
  /** When the person's link stops working. */
  expires_at: string;
}

export type SignupStatus = 'pending_confirmation' | 'in_review' | 'denied' | 'expired' | 'ready';

export interface Signup {
  id: string;
  status: SignupStatus;
  expires_at: string;
  /** The new API key, in the first `ready` answer only. */
  api_key: string | null;
}

export interface CardLink {
  /** Give this to the person who should pay. They open it without signing in. */
  url: string;
  expires_at: string;
}
