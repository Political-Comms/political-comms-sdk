import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { PoliticalCommsClient, PoliticalCommsError } from '@political-comms/sdk';
import { ACCOUNT_RESOURCES } from './account.js';
import { AUDIENCE_RESOURCES } from './audience.js';
import { CONTACTS_RESOURCES } from './contacts.js';
import { CONTENT_RESOURCES } from './content.js';
import { CONVERSATIONS_RESOURCES } from './conversations.js';
import { DOCS_TOOLS, DOCS_TOOL_NAMES, createDocsClient } from './docs.js';
import { DOMAIN_RESOURCES } from './domains.js';
import { EMAIL_RESOURCES } from './email.js';
import { NUMBER_RESOURCES } from './numbers.js';
import { OPT_OUT_RESOURCES } from './optOuts.js';
import { DEFAULT_PAGE_SIZE } from './params.js';
import { PROJECTS_RESOURCES } from './projects.js';
import { REGISTRATION_RESOURCES } from './registration.js';
import { s, type Args, type Mode, type Resource } from './resource.js';
import { SIGNUP_TOOLS, SIGNUP_TOOL_NAMES, runSignup } from './signup.js';
import { VERIFICATION_RESOURCES } from './verification.js';

const SERVER_INSTRUCTIONS =
  'Political Comms is a direct-to-carrier political texting platform for US campaigns, PACs, ' +
  'advocacy organizations, fundraisers, and elected officials. Use these tools to inspect ' +
  'organizations, projects, contact lists, analytics, and billing, and to create, test, and ' +
  'schedule compliant political SMS and MMS sends. An API key is required via the ' +
  'POLITICAL_COMMS_API_KEY environment variable (created in the dashboard under Admin > Settings > API and webhooks). ' +
  'Each resource has one read tool (read_*) and, where it can change, one write tool (write_*). A read tool ' +
  'lists, reads one record when id is given, and offers more through view. A write tool takes a required ' +
  'action and only the fields that action lists. Every write needs confirm: true, which you set only after ' +
  'the user confirmed that exact action; call it without confirm to get the text to show the user, with ' +
  'the cost estimate when the API has one. Actions that charge say so. ' +
  'To start texting, an organization registers a brand (write_brands) and a campaign on it (write_campaigns), a ' +
  'political committee first through Campaign Verify (write_campaign_verify_requests), or verifies a toll-free ' +
  'number (write_toll_free_verifications). read_projects view estimate prices a broadcast before it is created. ' +
  'Nothing here can delete, release or deactivate anything: that is done in the dashboard. ' +
  'Releasing a phone number, deleting a domain, removing an opt-out and deleting an opt-out group are done with ' +
  'the SDK, the command line tool or the API. ' +
  'Where a tool asks for an idempotency_key, keep it: a retry after a timeout must reuse it, never a new one. ' +
  'Rate limit per key: 600 requests/minute, bursts up to 600, refilling 10 per second. ' +
  'Email writes need the email entitlement on the organization and return ' +
  '403 ENTITLEMENT_REQUIRED without it; email reads are open. ' +
  'There is no inbound email or inbox surface. ' +
  'search_docs and get_doc read the public documentation and need no API key. ' +
  'With no account yet, signup_start and signup_status open one without a key; the person confirms by email.';

const confirmParam = {
  type: 'boolean',
  description:
    'Must be true to run this write. Set it only after the user has explicitly confirmed. Without it nothing ' +
    'runs, and the answer says what the action does and whether it charges.',
} as const;

function textResult(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] };
}

/** The answer of a list, plus how to get the rest when the API says there is more. */
function listResult(value: unknown): CallToolResult {
  const result = textResult(value);
  const page = (value as { data?: { has_more?: boolean; next_cursor?: string | null } } | null)?.data;
  if (page?.has_more && page.next_cursor) {
    result.content.push({
      type: 'text',
      text: `There are more results. For the next page, repeat this call with cursor ${JSON.stringify(page.next_cursor)}.`,
    });
  }
  return result;
}

function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}

function recoveryHint(err: PoliticalCommsError): string {
  if (err.statusCode === 429) {
    return (
      'The API allows 600 requests per minute per key (bursts up to 600, refilling 10 per second). ' +
      'Wait until the time in the X-RateLimit-Reset header (Unix seconds) before retrying; ' +
      'the SDK already waited through its retry budget.'
    );
  }
  if (err.statusCode === 401) {
    return (
      'The API key is missing or invalid. A human must create a key in the Political Comms ' +
      'dashboard (Admin > Settings > API and webhooks) and set it as the POLITICAL_COMMS_API_KEY environment variable ' +
      'for this MCP server.'
    );
  }
  if (err.code === 'ONBOARDING_INCOMPLETE') {
    return (
      'The organization has not finished required account setup (business profile or funding) ' +
      'within its 14-day grace window, so this create is blocked. A human must finish setup at ' +
      'the dashboard onboardingUrl in the error details before retrying.'
    );
  }
  if (err.code === 'ENTITLEMENT_REQUIRED') {
    return (
      'The organization is not entitled to this feature (see the entitlement key in the error ' +
      'details). This requires enablement by Political Comms; a human must contact support before ' +
      'retrying.'
    );
  }
  if (err.code === 'SENDING_PAUSED') {
    return (
      'Sending is paused for this organization or platform-wide (see scope in the error details), ' +
      'set by Political Comms. A human must confirm sending is resumed before retrying.'
    );
  }
  if (err.code === 'ORGANIZATION_SUSPENDED') {
    return 'The organization is suspended, so nothing was bought, registered or submitted. A human must contact support.';
  }
  if (err.code === 'ORGANIZATION_PAUSED') {
    return 'New purchases and registrations are paused for this organization or one above it, so nothing was bought, registered or submitted. Renewals and adding funds still work. A human must contact support before retrying.';
  }
  if (err.code === 'SEND_ENQUEUE_FAILED') {
    return 'A message could not be queued. That message was not sent or charged, so it is safe to retry. A test answers this only when no message was sent.';
  }
  if (err.code === 'VETTING_ORDER_UNCONFIRMED') {
    return 'The registry did not confirm the vetting order, so its fee is held, not lost. Do not retry at once: wait 10 minutes, then order again; that finds the vetting the fee paid for, or returns the fee first.';
  }
  if (err.statusCode === 403) {
    return 'The API key does not have access to this resource or organization.';
  }
  if (err.statusCode === 404) {
    return 'The resource was not found. Verify the ID by listing that resource with its read tool.';
  }
  if (err.code === 'NETWORK_ERROR') {
    return 'The API could not be reached. Check network connectivity and try again.';
  }
  return 'See https://politicalcomms.com/errors.md for error code documentation.';
}

/** A failure that may follow a charge: the caller must not move to a new key. */
function sameKeyHint(err: PoliticalCommsError, args: Args): string {
  const unsettled = err.statusCode === 0 || err.statusCode >= 500 || err.code === 'IDEMPOTENCY_CONFLICT';
  if (args.idempotency_key === undefined || !unsettled) return '';
  return (
    'Call again with the SAME idempotency_key and the same arguments, unless the message says to start over ' +
    'with a new key; a new key can charge twice. '
  );
}

/** Names the missing or refused fields, which the message alone may not. */
function errorDetails(err: PoliticalCommsError): string {
  const details = (err.body as { details?: unknown } | null | undefined)?.details;
  return details === undefined ? '' : `Details: ${JSON.stringify(details)}. `;
}

const RESOURCES: Resource[] = [
  ...ACCOUNT_RESOURCES,
  ...REGISTRATION_RESOURCES,
  ...VERIFICATION_RESOURCES,
  ...NUMBER_RESOURCES,
  ...DOMAIN_RESOURCES,
  ...OPT_OUT_RESOURCES,
  ...CONTACTS_RESOURCES,
  ...AUDIENCE_RESOURCES,
  ...PROJECTS_RESOURCES,
  ...CONTENT_RESOURCES,
  ...CONVERSATIONS_RESOURCES,
  ...EMAIL_RESOURCES,
];

/** The parameter that picks a mode, or undefined for a read tool that only lists. */
function selectorOf(resource: Resource): 'action' | 'view' | undefined {
  if (resource.write) return 'action';
  return Object.keys(resource.modes).every((mode) => mode === 'list') ? undefined : 'view';
}

/** The mode a call without a selector means. An action is never assumed. */
function defaultMode(resource: Resource, args: Args): string | undefined {
  if (resource.write) return undefined;
  if (args.id !== undefined && resource.modes.detail) return 'detail';
  return resource.modes.list ? 'list' : undefined;
}

function modeLine(name: string, mode: Mode, selector: string | undefined): string {
  const required = mode.required ?? [];
  const optional = Object.keys(mode.input ?? {}).filter((field) => !required.includes(field));
  // Clients cut a description at 2 KB. A long list is only pointed at: each field's own description names its modes.
  const named = selector && optional.length > 12 ? `the ${optional.length} fields marked ${name}` : optional.join(', ');
  const fields = [
    required.length ? `required: ${required.join(', ')}` : '',
    optional.length ? `optional: ${named}` : '',
  ].filter(Boolean);
  const label = selector ? `- ${name}: ` : '';
  return `${label}${mode.summary}${mode.charges ? ` ${mode.charges}` : ''} (${fields.join('; ') || 'no fields'})`;
}

/**
 * One advertised schema for a field several modes take: the constraints they agree on, and each
 * mode's description. The API that runs Claude refuses a tool whose input schema has a top-level
 * oneOf, so the modes are flattened here and each mode's own schema is enforced on the call.
 */
function mergeField(field: string, resource: Resource, selector: string | undefined): object {
  const uses = Object.entries(resource.modes)
    .filter(([, mode]) => mode.input?.[field])
    .map(([name, mode]) => ({ name, schema: mode.input![field] as Record<string, unknown> }));
  const [first, ...rest] = uses.map((use) => use.schema);
  const shared = Object.fromEntries(
    Object.entries(first!).filter(([key, value]) =>
      rest.every((schema) => JSON.stringify(schema[key]) === JSON.stringify(value)),
    ),
  );
  // Where modes differ on a type or its values, advertise every one; each mode still enforces its own.
  for (const key of ['type', 'enum']) {
    if (key in shared || !uses.every((use) => use.schema[key] !== undefined)) continue;
    shared[key] = [...new Set(uses.flatMap((use) => use.schema[key]))];
  }
  if (!selector) return shared;
  const texts = [...new Set(uses.map((use) => use.schema.description as string | undefined))];
  const description = texts
    .map((text) => {
      const names = uses.filter((use) => use.schema.description === text).map((use) => use.name);
      return `[${names.join(', ')}]${text ? ` ${text}` : ''}`;
    })
    .join(' ');
  return { ...shared, description };
}

function selectorParam(resource: Resource, selector: 'action' | 'view'): object {
  const details = Object.entries(resource.modes)
    .filter(([, mode]) => mode.details)
    .map(([name, mode]) => `${name}: ${mode.details}`);
  const omitted = resource.modes.list
    ? `Omit it to ${resource.modes.detail ? 'list, or to read one (detail) when id is given' : 'list'}.`
    : 'Required.';
  return {
    type: 'string',
    enum: Object.keys(resource.modes),
    description: [selector === 'view' ? omitted : 'What to do. Send only the fields that action takes.', ...details].join('\n\n'),
  };
}

function toTool(resource: Resource): Tool {
  const selector = selectorOf(resource);
  const modes = Object.values(resource.modes);
  const fields = [...new Set(modes.flatMap((mode) => Object.keys(mode.input ?? {})))];
  const alwaysRequired = fields.filter((field) => modes.every((mode) => mode.required?.includes(field)));
  const selectorRequired = selector && !resource.modes.list ? [selector] : [];
  return {
    name: resource.name,
    description: [
      resource.about + (resource.write ? ' Every action needs confirm: true.' : ''),
      ...Object.entries(resource.modes).map(([name, mode]) => modeLine(name, mode, selector)),
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        ...(selector ? { [selector]: selectorParam(resource, selector) } : {}),
        ...(resource.write ? { confirm: confirmParam } : {}),
        ...Object.fromEntries(fields.map((field) => [field, mergeField(field, resource, selector)])),
      },
      required: [...selectorRequired, ...alwaysRequired],
      additionalProperties: false,
    },
    annotations: resource.write
      ? { title: resource.title, readOnlyHint: false, destructiveHint: resource.write.destructive, idempotentHint: false }
      : { title: resource.title, readOnlyHint: true },
  };
}

const TOOLS: Tool[] = RESOURCES.map(toTool);

const ajv = new AjvJsonSchemaValidator();

/** Compiled once per mode: the provider keeps every schema object it is given, so one built per call would leak. */
const VALIDATORS = new Map(
  RESOURCES.flatMap((resource) => Object.values(resource.modes)).map((mode) => [
    mode,
    ajv.getValidator({ type: 'object', properties: mode.input ?? {} }),
  ]),
);

/** Picks the mode a call names and holds its arguments to that mode's own schema. */
function resolveCall(resource: Resource, rawArgs: Args): { label: string; mode: Mode; args: Args } {
  const selector = selectorOf(resource);
  const { confirm: _confirm, ...fields } = rawArgs;
  const args = resource.write ? fields : { ...rawArgs };
  const chosen = (selector ? args[selector] : undefined) ?? defaultMode(resource, args);
  if (selector) delete args[selector];
  const names = Object.keys(resource.modes);
  if (typeof chosen !== 'string' || !names.includes(chosen)) {
    throw new Error(`${resource.name} needs ${selector} to be one of: ${names.join(', ')}.`);
  }
  const mode = resource.modes[chosen]!;
  const label = selector ? `${resource.name} ${selector} ${chosen}` : resource.name;
  const input = mode.input ?? {};
  const missing = (mode.required ?? []).filter((field) => args[field] === undefined);
  const unknown = Object.keys(args).filter((field) => !Object.hasOwn(input, field));
  if (missing.length > 0 || unknown.length > 0) {
    const problems = [
      missing.length ? `needs ${missing.join(', ')}` : '',
      unknown.length ? `does not take ${unknown.join(', ')}` : '',
    ].filter(Boolean);
    throw new Error(`${label} ${problems.join(' and ')}. ${modeLine(chosen, mode, undefined)}`);
  }
  const checked = VALIDATORS.get(mode)!(args);
  if (!checked.valid) throw new Error(`${label} was not sent: ${checked.errorMessage}.`);
  // Only cursor lists: a `limit` without a cursor is a search or offset read with its own default.
  if (input.cursor) args.limit ??= DEFAULT_PAGE_SIZE;
  return { label, mode, args };
}

/** What the user must be told before saying yes, with the API's own estimate when it holds one. */
async function confirmationRequest(
  label: string,
  mode: Mode,
  args: Args,
  getClient: () => PoliticalCommsClient,
): Promise<string> {
  const parts = [`Not run: ${label} needs confirm: true.`, mode.summary];
  if (mode.charges) {
    let estimate: string | undefined;
    try {
      estimate = await mode.estimate?.(getClient(), args);
    } catch {
      // A missing key or an unreachable API must not hide the refusal; the user hears "no estimate".
    }
    parts.push(
      mode.charges,
      estimate ?? 'No cost estimate is available for this action: tell the user it charges, and do not guess an amount.',
    );
  }
  parts.push('Ask the user to confirm the exact action, then call the tool again with confirm: true.');
  return parts.join(' ');
}

async function start(): Promise<void> {
  const server = new Server(
    { name: 'political-comms', version: '0.33.0' },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS },
  );

  // The SDK client is created lazily so tools/list works without an API key.
  let client: PoliticalCommsClient | null = null;

  const docs = createDocsClient();

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...TOOLS, ...DOCS_TOOLS, ...SIGNUP_TOOLS] }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: rawArgs } = request.params;
    const args: Args = (rawArgs as Args) ?? {};

    // Public pages: answered before the API client exists, so they work without a key.
    if (DOCS_TOOL_NAMES.has(name)) {
      try {
        return name === 'search_docs'
          ? textResult(await docs.search(s(args, 'query')))
          : { content: [{ type: 'text', text: await docs.get(s(args, 'slug')) }] };
      } catch (cause) {
        return errorResult(cause instanceof Error ? cause.message : String(cause));
      }
    }

    if (SIGNUP_TOOL_NAMES.has(name)) {
      try {
        const keyless = new PoliticalCommsClient({ apiKey: null, baseUrl: process.env.POLITICAL_COMMS_BASE_URL });
        return textResult(await runSignup(keyless, name, args));
      } catch (cause) {
        if (!(cause instanceof PoliticalCommsError)) {
          return errorResult(cause instanceof Error ? cause.message : String(cause));
        }
        return errorResult(
          `Political Comms API error ${cause.code} (HTTP ${cause.statusCode}): ${cause.message}. ${errorDetails(cause)}`,
        );
      }
    }

    const resource = RESOURCES.find((entry) => entry.name === name);
    if (!resource) return errorResult(`Unknown tool: ${name}`);

    const getClient = () => (client ??= new PoliticalCommsClient({ baseUrl: process.env.POLITICAL_COMMS_BASE_URL }));

    let call: ReturnType<typeof resolveCall>;
    try {
      call = resolveCall(resource, args);
    } catch (cause) {
      return errorResult(cause instanceof Error ? cause.message : String(cause));
    }

    if (resource.write && args.confirm !== true) {
      return errorResult(await confirmationRequest(call.label, call.mode, call.args, getClient));
    }

    let api: PoliticalCommsClient;
    try {
      api = getClient();
    } catch (cause) {
      return errorResult(
        (cause instanceof Error ? cause.message : String(cause)) +
          ' A human must create a key in the Political Comms dashboard (Admin > Settings > API and webhooks) and set ' +
          'POLITICAL_COMMS_API_KEY in this MCP server configuration.',
      );
    }

    try {
      return listResult(await call.mode.run(api, call.args));
    } catch (cause) {
      if (cause instanceof PoliticalCommsError) {
        return errorResult(
          `Political Comms API error ${cause.code} (HTTP ${cause.statusCode}): ${cause.message}. ` +
            errorDetails(cause) +
            sameKeyHint(cause, call.args) +
            recoveryHint(cause),
        );
      }
      return errorResult(cause instanceof Error ? cause.message : String(cause));
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

start().catch((cause) => {
  console.error(cause instanceof Error ? cause.message : String(cause));
  process.exit(1);
});
