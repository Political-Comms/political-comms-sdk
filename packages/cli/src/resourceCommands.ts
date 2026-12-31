/**
 * Commands that are one API call each: a read, or a write whose body is a few
 * flags or a `--data-file`. A command with `yes` set spends money, sends, or
 * deletes, so it refuses to run without `--yes`. Where only some requests do
 * (a price check is free, a purchase is not), `yes` reads the flags.
 */
import { readFileSync } from 'node:fs';
import type {
  AddDomainRequest,
  AvailablePhoneNumber,
  BuyDomainRequest,
  Charge,
  ChargedResponse,
  CreateBrandRequest,
  CreateCampaignRequest,
  CreateCampaignVerifyRequestRequest,
  CreateDomainRequest,
  CreateDomainResult,
  Domain,
  CreateEmailDomainRequest,
  CreateEmailSenderRequest,
  CreateExportRequest,
  CreateOptOutGroupRequest,
  CreateOptOutRequest,
  CreateOrganizationRequest,
  CreatePhoneNumberRequest,
  CreateSegmentRequest,
  CreateTextTemplateRequest,
  CreateTollFreeVerificationRequest,
  CreateUploadRequest,
  CreateWebhookEndpointRequest,
  EmailDomain,
  EmailRecipientStatus,
  EmailTestSendResult,
  EstimateProjectRequest,
  LedgerEntryType,
  ListAvailablePhoneNumbersQuery,
  ListDomainsQuery,
  ListPhoneNumbersQuery,
  PreviewSegmentRequest,
  UpdateBalanceRequest,
  UpdateBrandRequest,
  UpdateCampaignRequest,
  UpdateCampaignVerifyRequestRequest,
  UpdateEmailCampaignRequest,
  UpdateEmailSenderRequest,
  UpdateEmailTemplateRequest,
  UpdateOptOutGroupRequest,
  UpdateOrganizationRequest,
  UpdatePhoneNumberRequest,
  UpdateSegmentRequest,
  UpdateTextTemplateRequest,
  UpdateTollFreeVerificationRequest,
  UpdateWebhookEndpointRequest,
  VetBrandRequest,
} from '@political-comms/sdk';
import type { CliClient, Flags } from './cli';
import {
  UsageError,
  kv,
  pageQuery,
  parseInteger,
  printCursorPage,
  printJson,
  printList,
  str,
  table,
  type CliIO,
  type Column,
} from './output';

interface Context {
  client: CliClient;
  /** The `<id>` argument; empty for a command that takes none. */
  id: string;
  flags: Flags;
  io: CliIO;
}

/** A sentence, or a function of the flags that returns one when this request needs `--yes`. */
type Confirm = string | ((flags: Flags) => string | undefined);

export interface ResourceCommand {
  takesId: boolean;
  /** What the command does that needs `--yes`. */
  yes?: Confirm;
  help: string;
  run: (context: Context) => Promise<number>;
}

interface Spec<Result> {
  yes?: Confirm;
  help: string;
  call: (context: Context) => Promise<Result>;
  print: (context: Context, result: Result) => void;
}

function build<Result>(takesId: boolean, spec: Spec<Result>): ResourceCommand {
  return {
    takesId,
    yes: spec.yes,
    help: spec.help,
    run: async (context) => {
      const result = await spec.call(context);
      if (context.flags.json) return printJson(context.io, result);
      spec.print(context, result);
      return 0;
    },
  };
}

const onId = <Result>(spec: Spec<Result>) => build(true, spec);
const plain = <Result>(spec: Spec<Result>) => build(false, spec);

type Data<T> = { data?: T };
type Row = object;

/** `--data-file`: the request body as the API takes it. A bad file sends nothing. */
function body<T>(flags: Flags): T {
  const path = flags['data-file'];
  if (!path) throw new UsageError('This command requires --data-file <path>, a JSON object');
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (cause) {
    throw new UsageError(`--data-file ${path}: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new UsageError(`--data-file ${path} must hold a JSON object`);
  }
  return parsed as T;
}

function need(value: string | undefined, flag: string): string {
  if (!value) throw new UsageError(`This command requires ${flag}`);
  return value;
}

function needList(value: string[] | undefined, flag: string): string[] {
  if (!value?.length) throw new UsageError(`This command requires at least one ${flag}`);
  return value;
}

const show = <T>({ io }: Context, result: Data<T>) => io.out(kv(result.data));

/** "Created brand br_1 (status: draft)." from whatever the write returned. */
function did(sentence: string) {
  return ({ io, id }: Context, result: Data<unknown>) => {
    const data = (result.data ?? {}) as { id?: unknown; status?: unknown };
    const status = data.status === undefined ? '' : ` (status: ${str(data.status)})`;
    io.out(`${sentence} ${str(data.id) || id}${status}.`);
  };
}

const deleted =
  (noun: string) =>
  ({ io, id }: Context) =>
    io.out(`Deleted ${noun} ${id}.`);

function printCharge({ io }: Context, charge: Charge | null | undefined): void {
  if (charge) io.out(`Charge: ${charge.amount} ${charge.currency} ${charge.product} (${charge.status}).`);
}

function charged(sentence: string) {
  return (context: Context, result: { data?: unknown; charge?: Charge | null }) => {
    did(sentence)(context, result);
    printCharge(context, result.charge);
  };
}

function testSent({ io }: Context, { data }: Data<EmailTestSendResult>): void {
  io.out(`Sent test to: ${data?.sent.join(', ') || '(nobody)'}. Cost: ${str(data?.cost)}.`);
  for (const item of data?.failed ?? []) io.out(`Failed: ${item.email} (${item.reason})`);
  for (const item of data?.skipped ?? []) io.out(`Skipped: ${item.email} (${item.reason})`);
}

type DnsRow = { type?: string; host?: string; name?: string; value?: string; priority?: number | null };

function showDomain({ io }: Context, { data }: Data<object>): void {
  const { dns_records: records = [], ...domain } = (data ?? {}) as { dns_records?: DnsRow[] };
  io.out(kv(domain));
  if (records.length === 0) return;
  io.out('');
  io.out(
    table(
      records.map((record) => ({ ...record, host: record.host ?? record.name })),
      [
        { key: 'type', header: 'TYPE' },
        { key: 'host', header: 'HOST' },
        { key: 'value', header: 'VALUE' },
        { key: 'priority', header: 'PRIORITY' },
      ],
    ),
  );
}

/** The one value of a flag the parser lets repeat for other commands. */
function single(value: string[] | undefined, command: string, flag: string): string | undefined {
  if ((value?.length ?? 0) > 1) throw new UsageError(`${command} takes one ${flag}`);
  return value?.[0];
}

/** Passed to the SDK only when given, so it keeps making its own key otherwise. */
const keyOption = (flags: Flags) =>
  flags['idempotency-key'] ? [{ idempotencyKey: flags['idempotency-key'] }] as const : ([] as const);

/** A charge that must survive a rerun: the caller owns the key, the CLI never makes one. */
function requiredKey(flags: Flags, command: string): { idempotencyKey: string } {
  const key = flags['idempotency-key'];
  if (!key) {
    throw new UsageError(
      `${command} requires --idempotency-key <key>, a value you choose. After a timeout or an ` +
        'unconfirmed answer, run the same command again with the same key so you are not charged twice',
    );
  }
  return { idempotencyKey: key };
}

/** A plain decimal, so nothing like "1e3" or "0x10" turns into an amount of money. */
function dollars(value: string | undefined, flag: string): number {
  const text = need(value, flag);
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) <= 0) {
    throw new UsageError(`${flag} must be a dollar amount such as 50 or 50.00`);
  }
  return Number(text);
}

/** Buying takes both fields; `purchase` without `expected_total` only asks the price. */
const buys = (request: CreateDomainRequest) => request.purchase === true && request.expected_total !== undefined;

function createDomain({ client, flags }: Context) {
  const request = body<CreateDomainRequest>(flags);
  if (buys(request)) return client.createDomain(request, requiredKey(flags, 'domains create (purchase)'));
  if (request.purchase !== true) return client.createDomain(request as AddDomainRequest, ...keyOption(flags));
  if (flags['idempotency-key']) {
    throw new UsageError('A price check takes no --idempotency-key; keep the key for the purchase');
  }
  return client.createDomain(request as BuyDomainRequest & { expected_total?: never });
}

function createDomainConfirm(flags: Flags): string | undefined {
  const request = body<CreateDomainRequest>(flags);
  if (buys(request)) return 'buys the domain and charges the first year to your balance';
  if (request.purchase === true) return undefined;
  return 'adds the domain and charges the setup fee to your balance';
}

function showCreatedDomain(context: Context, result: Data<CreateDomainResult>): void {
  const data = result.data;
  if (data?.status !== 'quote') {
    showDomain(context, result);
    for (const warning of (data as Domain | undefined)?.warnings ?? []) context.io.out(`Warning: ${warning.message}`);
    return;
  }
  context.io.out('PRICE CHECK ONLY: nothing was bought or charged.');
  context.io.out(kv(data));
  if (data.total) {
    context.io.out(
      `To buy, add "expected_total": "${data.total}" to the file and run again with ` +
        '--idempotency-key <key> --yes.',
    );
  }
}

function updateNumberConfirm(flags: Flags): string | undefined {
  const change = body<UpdatePhoneNumberRequest>(flags);
  if (change.campaign_id === undefined && change.parked === undefined) return undefined;
  return 'can put a parked number back into use, which charges for the rest of the month';
}

function availableNumbers({ io }: Context, { data }: Data<AvailablePhoneNumber[]>): void {
  io.out(
    table(
      (data ?? []).map((item) => ({ ...item, features: item.features?.join(',') })),
      columns(['number', 'NUMBER'], ['type', 'TYPE'], ['state', 'STATE'], ['city', 'CITY'], ['features', 'FEATURES']),
    ),
  );
}

const columns = (...pairs: Array<[string, string]>): Column[] => pairs.map(([key, header]) => ({ key, header }));

function cursorList<T extends Row>(
  help: string,
  list: (context: Context) => Promise<Data<{ data: T[]; has_more: boolean; next_cursor: string | null }>>,
  cols: Column[],
  takesId = false,
): ResourceCommand {
  return build(takesId, {
    help,
    call: list,
    print: ({ io }, result) => printCursorPage(io, result.data, cols),
  });
}

function wholeList<T extends Row>(
  help: string,
  lists: (context: Context) => Parameters<typeof printList<T>>[2],
  cols: Column[],
): ResourceCommand {
  return { takesId: false, help, run: (context) => printList(context.io, context.flags, lists(context), cols) };
}

const org = (flags: Flags) => ({ organization_id: flags['organization-id'] });
const paging = (flags: Flags) => pageQuery(flags) ?? {};

const organizations: Record<string, ResourceCommand> = {
  'orgs get': onId({
    help: 'Show one organization',
    call: ({ client, id }) => client.getOrganization(id),
    print: show,
  }),
  'orgs create': plain({
    help: 'Create a sub-organization (--data-file)',
    call: ({ client, flags }) => client.createOrganization(body<CreateOrganizationRequest>(flags)),
    print: did('Created organization'),
  }),
  'orgs update': onId({
    help: 'Change contact details or branding (--data-file)',
    call: ({ client, id, flags }) => client.updateOrganization(id, body<UpdateOrganizationRequest>(flags)),
    print: did('Updated organization'),
  }),
};

const brands: Record<string, ResourceCommand> = {
  'brands list': wholeList(
    'List brands (--organization-id, --limit, --cursor)',
    ({ client, flags }) => ({
      all: () => client.listBrands(org(flags)),
      page: (query) => client.listBrandsPage({ ...org(flags), ...query }),
    }),
    columns(['id', 'ID'], ['brand_name', 'NAME'], ['status', 'STATUS'], ['org_name', 'ORG']),
  ),
  'brands get': onId({ help: 'Show one brand', call: ({ client, id }) => client.getBrand(id), print: show }),
  'brands create': plain({
    help: 'Save a brand draft (--data-file); nothing is sent or charged until brands submit',
    call: ({ client, flags }) => client.createBrand(body<CreateBrandRequest>(flags)),
    print: did('Created brand'),
  }),
  'brands update': onId({
    help: 'Edit a brand (--data-file); a registered brand is updated at the registry too, free',
    call: ({ client, id, flags }) => client.updateBrand(id, body<UpdateBrandRequest>(flags)),
    print: did('Updated brand'),
  }),
  'brands delete': onId({
    yes: 'deletes the brand; the registration fee is not refunded',
    help: 'Delete a brand (--yes)',
    call: ({ client, id }) => client.deleteBrand(id),
    print: deleted('brand'),
  }),
  'brands submit': onId({
    yes: 'sends the brand to the registry and charges the registration fee',
    help: 'Register a brand: CHARGES the fee (--yes)',
    call: ({ client, id }) => client.submitBrand(id),
    print: charged('Submitted brand'),
  }),
  'brands vet': onId({
    yes: 'orders or attaches a vetting and can charge for it',
    help: 'Vet a brand: can CHARGE (--type external, or --type existing --token <token>; --yes)',
    call: ({ client, id, flags }) => client.vetBrand(id, vetRequest(flags)),
    print: charged('Requested vetting for brand'),
  }),
};

function vetRequest(flags: Flags): VetBrandRequest {
  if (flags.type === 'external') return { type: 'external' };
  if (flags.type === 'existing') return { type: 'existing', campaign_verify_token: need(flags.token, '--token') };
  throw new UsageError('brands vet requires --type external|existing');
}

const campaigns: Record<string, ResourceCommand> = {
  'campaigns list': wholeList(
    'List 10DLC campaigns (--organization-id, --brand-id, --limit, --cursor); --ended lists the ones that are over',
    ({ client, flags }) => {
      const filters = { ...org(flags), brand_id: flags['brand-id'], ended: flags.ended };
      return {
        all: () => client.listCampaigns(filters),
        page: (query) => client.listCampaignsPage({ ...filters, ...query }),
      };
    },
    columns(['id', 'ID'], ['name', 'NAME'], ['status', 'STATUS'], ['brand_name', 'BRAND'], ['org_name', 'ORG']),
  ),
  'campaigns get': onId({ help: 'Show one campaign', call: ({ client, id }) => client.getCampaign(id), print: show }),
  'campaigns create': plain({
    help: 'Save a campaign draft (--data-file)',
    call: ({ client, flags }) => client.createCampaign(body<CreateCampaignRequest>(flags)),
    print: did('Created campaign'),
  }),
  'campaigns update': onId({
    help: 'Edit a campaign (--data-file)',
    call: ({ client, id, flags }) => client.updateCampaign(id, body<UpdateCampaignRequest>(flags)),
    print: did('Updated campaign'),
  }),
  'campaigns delete': onId({
    yes: 'deletes the campaign',
    help: 'Delete a campaign (--yes)',
    call: ({ client, id }) => client.deleteCampaign(id),
    print: deleted('campaign'),
  }),
  'campaigns submit': onId({
    yes: 'sends the campaign for carrier review and charges the fee',
    help: 'Register a campaign: CHARGES the fee ([--appeal-reason], --yes)',
    call: ({ client, id, flags }) => {
      const reason = flags['appeal-reason'];
      return client.submitCampaign(id, reason ? { appeal_reason: reason } : undefined);
    },
    print: charged('Submitted campaign'),
  }),
  'campaigns deactivate': onId({
    yes: 'deactivates the campaign, which stops it sending',
    help: 'Deactivate a campaign (--yes)',
    call: ({ client, id }) => client.deactivateCampaign(id),
    print: ({ io, id }) => io.out(`Deactivated campaign ${id}.`),
  }),
};

const numbers: Record<string, ResourceCommand> = {
  'tracking-domains list': wholeList(
    'List link domains (--organization-id, --limit, --cursor)',
    ({ client, flags }) => ({
      all: () => client.listTrackingDomains(org(flags)),
      page: (query) => client.listTrackingDomainsPage({ ...org(flags), ...query }),
    }),
    columns(['id', 'ID'], ['domain', 'DOMAIN'], ['source', 'SOURCE'], ['status', 'STATUS']),
  ),
  'phone-numbers list': wholeList(
    'List sending numbers (--organization-id, --brand-id, --campaign-id, --channel, --owner-type, --limit, --cursor)',
    ({ client, flags }) => {
      const filters = {
        ...org(flags),
        brand_id: flags['brand-id'],
        campaign_id: flags['campaign-id'],
        channel: flags.channel as ListPhoneNumbersQuery['channel'],
        owner_type: flags['owner-type'] as ListPhoneNumbersQuery['owner_type'],
      };
      return {
        all: () => client.listPhoneNumbers(filters),
        page: (query) => client.listPhoneNumbersPage({ ...filters, ...query }),
      };
    },
    columns(['id', 'ID'], ['number', 'NUMBER'], ['channel', 'CHANNEL'], ['status', 'STATUS'], ['org_name', 'ORG']),
  ),
  'phone-numbers available': plain({
    help: 'Search numbers for sale (--type local|toll_free, --area-code, --state, --city, --contains, --limit)',
    call: ({ client, flags }) =>
      client.listAvailablePhoneNumbers({
        type: flags.type as ListAvailablePhoneNumbersQuery['type'],
        area_code: flags['area-code'],
        state: flags.state,
        city: flags.city,
        contains: flags.contains,
        limit: parseInteger(flags.limit, '--limit'),
      }),
    print: availableNumbers,
  }),
  'phone-numbers create': plain({
    yes: 'buys the numbers, charging this month now and the monthly rate after',
    help: 'Buy numbers: CHARGES (--data-file, --yes; pass --idempotency-key so a rerun cannot order twice)',
    call: ({ client, flags }) =>
      client.createPhoneNumber(body<CreatePhoneNumberRequest>(flags), ...keyOption(flags)),
    print: (context, { data, charge }) => {
      context.io.out(table(data ?? [], columns(['id', 'ID'], ['number', 'NUMBER'], ['status', 'STATUS'])));
      printCharge(context, charge);
    },
  }),
  'phone-numbers get': onId({
    help: 'Show one number and its shares',
    call: ({ client, id }) => client.getPhoneNumber(id),
    print: show,
  }),
  'phone-numbers update': onId({
    yes: updateNumberConfirm,
    help: 'Change a number or short code replies (--data-file); reactivating a parked one CHARGES, needs --yes',
    call: ({ client, id, flags }) =>
      client.updatePhoneNumber(id, body<UpdatePhoneNumberRequest>(flags), ...keyOption(flags)),
    print: charged('Updated phone number'),
  }),
  'phone-numbers delete': onId({
    yes: 'releases the number for good, with no refund',
    help: 'Release a number for good (--yes)',
    call: ({ client, id }) => client.deletePhoneNumber(id),
    print: ({ io, id }) => io.out(`Released phone number ${id}.`),
  }),
};

const domains: Record<string, ResourceCommand> = {
  'domains list': cursorList(
    'List domains (--purpose link|app|registration, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listDomains({ ...org(flags), purpose: flags.purpose as ListDomainsQuery['purpose'], ...paging(flags) }),
    columns(['id', 'ID'], ['domain', 'DOMAIN'], ['purpose', 'PURPOSE'], ['status', 'STATUS']),
  ),
  'domains get': onId({
    help: 'Show one domain or purchase and its DNS records',
    call: ({ client, id }) => client.getDomain(id),
    print: showDomain,
  }),
  'domains create': plain({
    yes: createDomainConfirm,
    help:
      'Add or buy a domain (--data-file). Adding CHARGES the setup fee (--yes). "purchase": true without ' +
      '"expected_total" is a PRICE CHECK that buys nothing. With "expected_total" it BUYS: --yes and ' +
      '--idempotency-key required; after a timeout or an unconfirmed answer, run the same command again ' +
      'with the same key',
    call: createDomain,
    print: showCreatedDomain,
  }),
  'domains verify': onId({
    help: 'Check the DNS records now; restarting a failed domain can charge a returned setup fee again',
    call: ({ client, id }) => client.verifyDomain(id),
    print: showDomain,
  }),
  'domains delete': onId({
    yes: 'removes the domain; the setup fee is not returned',
    help: 'Remove a domain ([--replacement-id] takes over unsent work; --yes)',
    call: ({ client, id, flags }) => client.deleteDomain(id, { replacement_id: flags['replacement-id'] }),
    print: deleted('domain'),
  }),
};

const signups: Record<string, ResourceCommand> = {
  'signup start': plain({
    yes: 'emails that person a link to open the account',
    help:
      'Open an account; no API key. Emails that person a link to confirm (--email, ' +
      '--organization-name, --first-name, --last-name, [--website, --agent-name], ' +
      '[--secret, to restart one], --yes)',
    call: ({ client, flags }) =>
      client.startSignup(
        {
          email: need(flags.email, '--email'),
          organization_name: need(flags['organization-name'], '--organization-name'),
          first_name: need(flags['first-name'], '--first-name'),
          last_name: need(flags['last-name'], '--last-name'),
          website: flags.website,
          agent_name: flags['agent-name'],
        },
        { secret: flags.secret },
      ),
    print: (context, result) => {
      show(context, result);
      context.io.out(
        `\nGive this code to the person: ${result.data.user_code}\n` +
          'The page their email opens asks for it, and the email does not carry it.',
      );
    },
  }),
  'signup status': onId({
    help: 'Read a sign-up; no API key (--secret). The first ready answer prints the new key, one time only',
    call: ({ client, id, flags }) => client.getSignup(id, need(flags.secret, '--secret')),
    print: show,
  }),
};

const balanceAndLedger: Record<string, ResourceCommand> = {
  'balance get': plain({
    help: 'Show the balance and auto-recharge (--organization-id)',
    call: ({ client, flags }) => client.getBalance(org(flags)),
    print: show,
  }),
  'balance update': plain({
    yes: 'changes auto-recharge, which can charge the saved card',
    help: 'Change auto-recharge (--data-file, --yes). A key with a daily add-funds limit can only turn it off',
    call: ({ client, flags }) => client.updateBalance(body<UpdateBalanceRequest>(flags), ...keyOption(flags)),
    print: show,
  }),
  'balance card-link': plain({
    help: 'Get a 30-minute link where a person types a card; give it to them',
    call: ({ client }) => client.createCardLink(),
    print: show,
  }),
  'balance add-funds': plain({
    yes: 'charges the saved card',
    help:
      'CHARGE the saved card (--amount, --idempotency-key, --yes). After a timeout or an unconfirmed ' +
      'answer, run the same command again with the same key',
    call: ({ client, flags }) =>
      client.addFunds({ amount: dollars(flags.amount, '--amount') }, requiredKey(flags, 'balance add-funds')),
    print: show,
  }),
  'ledger list': cursorList(
    'List ledger entries (--type usage|payment|refund|adjustment, --from, --to, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listLedgerEntries({
        ...org(flags),
        type: flags.type as LedgerEntryType | undefined,
        from: flags.from,
        to: flags.to,
        ...paging(flags),
      }),
    columns(['created_at', 'CREATED'], ['type', 'TYPE'], ['amount', 'AMOUNT'], ['description', 'DESCRIPTION']),
  ),
  'invoices list': cursorList(
    'List monthly invoices (--organization-id, --limit, --cursor)',
    ({ client, flags }) => client.listInvoices({ ...org(flags), ...paging(flags) }),
    columns(
      ['invoice_number', 'NUMBER'],
      ['period', 'PERIOD'],
      ['usage', 'USAGE'],
      ['payments', 'PAYMENTS'],
      ['closing_balance', 'CLOSING'],
    ),
  ),
};

const optOuts: Record<string, ResourceCommand> = {
  'opt-outs list': cursorList(
    'List opt-outs (--phone, --brand-id, --toll-free-verification-id, --phone-number-id, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listOptOuts({
        ...org(flags),
        phone: single(flags.phone, 'opt-outs list', '--phone'),
        brand_id: flags['brand-id'],
        toll_free_verification_id: flags['toll-free-verification-id'],
        phone_number_id: single(flags['phone-number-id'], 'opt-outs list', '--phone-number-id'),
        ...paging(flags),
      }),
    columns(['id', 'ID'], ['phone', 'PHONE'], ['method', 'METHOD'], ['blocks', 'BLOCKS'], ['opted_out_at', 'OPTED OUT']),
  ),
  'opt-outs create': plain({
    help: 'Record an opt-out (--data-file)',
    call: ({ client, flags }) => client.createOptOut(body<CreateOptOutRequest>(flags), ...keyOption(flags)),
    print: did('Created opt-out'),
  }),
  'opt-outs delete': onId({
    yes: 'removes the opt-out, so the person can be texted again',
    help: 'Remove an opt-out (--yes)',
    call: ({ client, id }) => client.deleteOptOut(id),
    print: deleted('opt-out'),
  }),
  'opt-out-groups list': cursorList(
    'List opt-out groups (--organization-id, --limit, --cursor)',
    ({ client, flags }) => client.listOptOutGroups({ ...org(flags), ...paging(flags) }),
    columns(['id', 'ID'], ['name', 'NAME'], ['organization_id', 'ORG']),
  ),
  'opt-out-groups create': plain({
    help: 'Create a group of senders that share opt-outs (--data-file)',
    call: ({ client, flags }) =>
      client.createOptOutGroup(body<CreateOptOutGroupRequest>(flags), ...keyOption(flags)),
    print: did('Created opt-out group'),
  }),
  'opt-out-groups update': onId({
    help: 'Rename a group or replace its senders (--data-file)',
    call: ({ client, id, flags }) =>
      client.updateOptOutGroup(id, body<UpdateOptOutGroupRequest>(flags), ...keyOption(flags)),
    print: did('Updated opt-out group'),
  }),
  'opt-out-groups delete': onId({
    yes: 'deletes the group, so its senders stop sharing opt-outs',
    help: 'Delete an opt-out group (--yes)',
    call: ({ client, id }) => client.deleteOptOutGroup(id),
    print: deleted('opt-out group'),
  }),
};

const tollFree: Record<string, ResourceCommand> = {
  'toll-free-verifications list': wholeList(
    'List toll-free verifications (--organization-id, --status, --limit, --cursor)',
    ({ client, flags }) => {
      const filters = { ...org(flags), status: flags.status as never };
      return {
        all: () => client.listTollFreeVerifications(filters),
        page: (query) => client.listTollFreeVerificationsPage({ ...filters, ...query }),
      };
    },
    columns(['id', 'ID'], ['name', 'NAME'], ['status', 'STATUS'], ['org_name', 'ORG']),
  ),
  'toll-free-verifications get': onId({
    help: 'Show one toll-free verification',
    call: ({ client, id }) => client.getTollFreeVerification(id),
    print: show,
  }),
  'toll-free-verifications create': plain({
    help: 'Save a verification draft (--data-file)',
    call: ({ client, flags }) => client.createTollFreeVerification(body<CreateTollFreeVerificationRequest>(flags)),
    print: did('Created toll-free verification'),
  }),
  'toll-free-verifications update': onId({
    help: 'Edit a verification (--data-file)',
    call: ({ client, id, flags }) =>
      client.updateTollFreeVerification(id, body<UpdateTollFreeVerificationRequest>(flags)),
    print: did('Updated toll-free verification'),
  }),
  'toll-free-verifications delete': onId({
    yes: 'deletes the verification',
    help: 'Delete a verification (--yes)',
    call: ({ client, id }) => client.deleteTollFreeVerification(id),
    print: deleted('toll-free verification'),
  }),
  'toll-free-verifications submit': onId({
    yes: 'sends the verification to the carrier for review',
    help: 'Send a verification for carrier review; free (--yes)',
    call: ({ client, id }) => client.submitTollFreeVerification(id),
    print: did('Submitted toll-free verification'),
  }),
};

const campaignVerify: Record<string, ResourceCommand> = {
  'campaign-verify list': cursorList(
    'List Campaign Verify requests (--status, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listCampaignVerifyRequests({ ...org(flags), status: flags.status as never, ...paging(flags) }),
    columns(['id', 'ID'], ['name', 'NAME'], ['status', 'STATUS'], ['brand_id', 'BRAND'], ['expires_at', 'EXPIRES']),
  ),
  'campaign-verify get': onId({
    help: 'Show one request (a verified one includes its token)',
    call: ({ client, id }) => client.getCampaignVerifyRequest(id),
    print: show,
  }),
  'campaign-verify create': plain({
    help: 'Save a draft, or import a token (--data-file); free',
    call: ({ client, flags }) => client.createCampaignVerifyRequest(body<CreateCampaignVerifyRequestRequest>(flags)),
    print: did('Created Campaign Verify request'),
  }),
  'campaign-verify update': onId({
    help: 'Edit a draft (--data-file)',
    call: ({ client, id, flags }) =>
      client.updateCampaignVerifyRequest(id, body<UpdateCampaignVerifyRequestRequest>(flags)),
    print: did('Updated Campaign Verify request'),
  }),
  'campaign-verify delete': onId({
    yes: 'deletes the request',
    help: 'Delete a request (--yes)',
    call: ({ client, id }) => client.deleteCampaignVerifyRequest(id),
    print: deleted('Campaign Verify request'),
  }),
  'campaign-verify submit': onId({
    yes: 'charges the Campaign Verify fee and sends the request',
    help: 'Send a request for review: CHARGES the fee (--yes)',
    call: ({ client, id }) => client.submitCampaignVerifyRequest(id),
    print: charged('Submitted Campaign Verify request'),
  }),
  'campaign-verify renew': onId({
    help: 'Open a free draft for the next election cycle',
    call: ({ client, id }) => client.renewCampaignVerifyRequest(id),
    print: did('Created renewal draft'),
  }),
  'campaign-verify verify-pin': onId({
    help: 'Finish verification with the PIN the committee received (--pin)',
    call: ({ client, id, flags }) => client.verifyCampaignVerifyRequestPin(id, { pin: need(flags.pin, '--pin') }),
    print: did('Verified Campaign Verify request'),
  }),
  'campaign-verify resend-pin': onId({
    yes: 'sends the committee a new PIN message',
    help: 'Send the committee its PIN again (--yes)',
    call: ({ client, id }) => client.resendCampaignVerifyRequestPin(id),
    print: did('Sent a new PIN for Campaign Verify request'),
  }),
};

const webhooks: Record<string, ResourceCommand> = {
  'webhooks endpoints create': plain({
    help: 'Create an endpoint (--data-file); prints its signing secret, shown only once',
    call: ({ client, flags }) => client.createWebhookEndpoint(body<CreateWebhookEndpointRequest>(flags)),
    print: ({ io }, { data }) => {
      io.out(`Created webhook endpoint ${data.id}.`);
      io.out(`Signing secret (shown only now): ${data.secret}`);
    },
  }),
  'webhooks endpoints update': onId({
    help: 'Change an endpoint (--data-file)',
    call: ({ client, id, flags }) => client.updateWebhookEndpoint(id, body<UpdateWebhookEndpointRequest>(flags)),
    print: did('Updated webhook endpoint'),
  }),
  'webhooks endpoints delete': onId({
    yes: 'deletes the endpoint, which stops its events',
    help: 'Delete an endpoint (--yes)',
    call: ({ client, id }) => client.deleteWebhookEndpoint(id),
    print: deleted('webhook endpoint'),
  }),
  'webhooks endpoints rotate-secret': onId({
    yes: 'replaces the signing secret, and the old one stops working at once',
    help: 'Make a new signing secret; the old one stops at once (--yes)',
    call: ({ client, id }) => client.rotateWebhookEndpointSecret(id),
    print: ({ io, id }, { data }) => {
      io.out(`Rotated the secret of webhook endpoint ${id}.`);
      io.out(`Signing secret (shown only now): ${data.secret}`);
    },
  }),
  'webhooks endpoints test': onId({
    yes: 'sends a sample event to the endpoint URL',
    help: 'Send a sample event; no text is sent (--yes)',
    call: ({ client, id }) => client.testWebhookEndpoint(id),
    print: ({ io, id }, { data }) => io.out(`Queued test delivery ${data.delivery_id} to endpoint ${id}.`),
  }),
};

const projects: Record<string, ResourceCommand> = {
  'projects estimate': plain({
    help: 'What a broadcast would reach and cost (--data-file); nothing is saved or sent',
    call: ({ client, flags }) => client.estimateProject(body<EstimateProjectRequest>(flags)),
    print: show,
  }),
  'projects approve': onId({
    help: 'Approve a project awaiting approval; it does not send or schedule',
    call: ({ client, id }) => client.approveProject(id),
    print: did('Approved project'),
  }),
  'projects reject': onId({
    help: 'Send a project awaiting approval back to testing ([--reason])',
    call: ({ client, id, flags }) =>
      client.rejectProject(id, flags.reason ? { reason: flags.reason } : undefined),
    print: did('Rejected project'),
  }),
  'projects delete': onId({
    yes: 'deletes the project and cannot be undone',
    help: 'Delete a project; messages still waiting are not sent (--yes)',
    call: ({ client, id }) => client.deleteProject(id),
    print: deleted('project'),
  }),
};

const audience: Record<string, ResourceCommand> = {
  'conversations update': onId({
    help: 'Tag, mark read, close or reopen (--add-tag, --remove-tag, repeatable; --mark-read; --status active|inactive)',
    call: ({ client, id, flags }) => {
      const add = flags['add-tag'];
      const remove = flags['remove-tag'];
      const { status } = flags;
      if (status !== undefined && status !== 'active' && status !== 'inactive') {
        throw new UsageError('conversations update --status must be active or inactive');
      }
      if (!add && !remove && !flags['mark-read'] && !status) {
        throw new UsageError('conversations update requires --add-tag, --remove-tag, --mark-read or --status');
      }
      return client.updateConversation(id, {
        ...(add && { add_tags: add }),
        ...(remove && { remove_tags: remove }),
        ...(flags['mark-read'] && { read: true as const }),
        ...(status && { status }),
      });
    },
    print: ({ io, id }) => io.out(`Updated conversation ${id}.`),
  }),
  'contact-lists members': cursorList(
    'List the contacts on a list (--channel text|email, --limit, --cursor)',
    ({ client, id, flags }) =>
      client.listContactListMembers(id, { channel: flags.channel as never, ...paging(flags) }),
    columns(['id', 'ID'], ['phone', 'PHONE'], ['email', 'EMAIL'], ['opted_out', 'OPTED OUT']),
    true,
  ),
  'uploads create': plain({
    help: 'Get a one-time URL to upload a contact file (--data-file)',
    call: ({ client, flags }) => client.createUpload(body<CreateUploadRequest>(flags)),
    print: ({ io }, { data }) =>
      io.out(
        kv({
          id: data.id,
          method: data.upload.method,
          url: data.upload.url,
          headers: data.upload.headers,
          expires_at: data.upload.expires_at,
        }),
      ),
  }),
  'people list': cursorList(
    'Find people (--phone, --email, --organization-id, --limit, --cursor)',
    ({ client, flags }) => {
      if ((flags.phone?.length ?? 0) > 1) throw new UsageError('people list takes one --phone');
      return client.listPeople({ ...org(flags), phone: flags.phone?.[0], email: flags.email, ...paging(flags) });
    },
    columns(['id', 'ID'], ['phone', 'PHONE'], ['email', 'EMAIL'], ['first_name', 'FIRST'], ['last_name', 'LAST']),
  ),
  'people timeline': cursorList(
    'Messages sent to and from one person (--limit, --cursor)',
    ({ client, id, flags }) => client.listPersonTimeline(id, paging(flags)),
    columns(['id', 'ID'], ['type', 'TYPE'], ['at', 'AT'], ['status', 'STATUS'], ['text', 'TEXT'], ['subject', 'SUBJECT']),
    true,
  ),
};

const segments: Record<string, ResourceCommand> = {
  'segments list': cursorList(
    'List segments (--channel, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listSegments({ ...org(flags), channel: flags.channel as never, ...paging(flags) }),
    columns(['id', 'ID'], ['name', 'NAME'], ['channel', 'CHANNEL'], ['status', 'STATUS'], ['count', 'COUNT']),
  ),
  'segments get': onId({ help: 'Show one segment', call: ({ client, id }) => client.getSegment(id), print: show }),
  'segments preview': plain({
    help: 'Count who the rules match (--data-file); nothing is saved',
    call: ({ client, flags }) => client.previewSegment(body<PreviewSegmentRequest>(flags)),
    print: show,
  }),
  'segments create': plain({
    help: 'Create a segment (--data-file)',
    call: ({ client, flags }) => client.createSegment(body<CreateSegmentRequest>(flags)),
    print: did('Created segment'),
  }),
  'segments update': onId({
    help: 'Change a segment (--data-file)',
    call: ({ client, id, flags }) => client.updateSegment(id, body<UpdateSegmentRequest>(flags)),
    print: did('Updated segment'),
  }),
  'segments delete': onId({
    yes: 'deletes the segment',
    help: 'Delete a segment (--yes)',
    call: ({ client, id }) => client.deleteSegment(id),
    print: deleted('segment'),
  }),
};

const textTemplates: Record<string, ResourceCommand> = {
  'text-templates list': cursorList(
    'List text templates (--type, --search, --organization-id, --limit, --cursor)',
    ({ client, flags }) =>
      client.listTextTemplates({ ...org(flags), type: flags.type as never, search: flags.search, ...paging(flags) }),
    columns(['id', 'ID'], ['name', 'NAME'], ['type', 'TYPE'], ['updated_at', 'UPDATED']),
  ),
  'text-templates get': onId({
    help: 'Show one text template',
    call: ({ client, id }) => client.getTextTemplate(id),
    print: show,
  }),
  'text-templates create': plain({
    help: 'Create a text template (--data-file)',
    call: ({ client, flags }) => client.createTextTemplate(body<CreateTextTemplateRequest>(flags)),
    print: did('Created text template'),
  }),
  'text-templates update': onId({
    help: 'Change a text template (--data-file)',
    call: ({ client, id, flags }) => client.updateTextTemplate(id, body<UpdateTextTemplateRequest>(flags)),
    print: did('Updated text template'),
  }),
  'text-templates delete': onId({
    yes: 'deletes the template',
    help: 'Delete a text template (--yes)',
    call: ({ client, id }) => client.deleteTextTemplate(id),
    print: deleted('text template'),
  }),
};

const emailDomainsAndSenders: Record<string, ResourceCommand> = {
  'email domains get': onId({
    help: 'Show one sending domain and its DNS records',
    call: ({ client, id }) => client.getEmailDomain(id),
    print: showDomain,
  }),
  'email domains create': plain({
    help: 'Add a sending domain (--data-file)',
    call: ({ client, flags }) => client.createEmailDomain(body<CreateEmailDomainRequest>(flags)),
    print: showDomain,
  }),
  'email domains verify': onId({
    help: 'Check the published DNS records',
    call: ({ client, id }) => client.verifyEmailDomain(id),
    print: showDomain,
  }),
  'email domains delete': onId({
    yes: 'deletes the sending domain',
    help: 'Delete a sending domain (--yes)',
    call: ({ client, id }) => client.deleteEmailDomain(id),
    print: deleted('email domain'),
  }),
  'email senders get': onId({
    help: 'Show one sender identity',
    call: ({ client, id }) => client.getEmailSender(id),
    print: show,
  }),
  'email senders create': plain({
    help: 'Create a sender identity, as a draft (--data-file)',
    call: ({ client, flags }) => client.createEmailSender(body<CreateEmailSenderRequest>(flags)),
    print: did('Created email sender'),
  }),
  'email senders update': onId({
    help: 'Change, activate or pause a sender (--data-file)',
    call: ({ client, id, flags }) => client.updateEmailSender(id, body<UpdateEmailSenderRequest>(flags)),
    print: did('Updated email sender'),
  }),
  'email senders delete': onId({
    yes: 'deletes the sender identity',
    help: 'Delete a sender identity (--yes)',
    call: ({ client, id }) => client.deleteEmailSender(id),
    print: deleted('email sender'),
  }),
};

const emailCampaignsAndTemplates: Record<string, ResourceCommand> = {
  'email campaigns update': onId({
    help: 'Edit a campaign (--data-file); can return a scheduled one to draft',
    call: ({ client, id, flags }) => client.updateEmailCampaign(id, body<UpdateEmailCampaignRequest>(flags)),
    print: did('Updated email campaign'),
  }),
  'email campaigns delete': onId({
    yes: 'deletes the email campaign',
    help: 'Delete an email campaign (--yes)',
    call: ({ client, id }) => client.deleteEmailCampaign(id),
    print: deleted('email campaign'),
  }),
  'email campaigns copy': onId({
    help: 'Copy a campaign to a new draft (drops lists and schedule)',
    call: ({ client, id }) => client.copyEmailCampaign(id),
    print: ({ io, id }, { data }) => io.out(`Copied email campaign ${id} to ${data.id} (status: ${data.status}).`),
  }),
  'email campaigns approve': onId({
    help: 'Approve a campaign awaiting approval; it does not send or schedule',
    call: ({ client, id }) => client.approveEmailCampaign(id),
    print: did('Approved email campaign'),
  }),
  'email campaigns test': onId({
    yes: 'sends real, charged email',
    help: 'SEND a charged test email (--recipient, repeatable, 1 to 5; --yes)',
    call: ({ client, id, flags }) =>
      client.testEmailCampaign(id, { to: needList(flags.recipient, '--recipient') }),
    print: testSent,
  }),
  'email campaigns recipients': cursorList(
    'List a campaign\'s recipients (--status, --limit, --cursor)',
    ({ client, id, flags }) =>
      client.listEmailCampaignRecipients(id, {
        status: flags.status as EmailRecipientStatus | undefined,
        ...paging(flags),
      }),
    columns(['email', 'EMAIL'], ['status', 'STATUS'], ['not_sent_reason', 'NOT SENT'], ['sent_at', 'SENT']),
    true,
  ),
  'email campaigns report': onId({
    help: 'Show the campaign report (--sections)',
    call: ({ client, id, flags }) => client.getEmailCampaignReport(id, { sections: flags.sections }),
    print: show,
  }),
  'email templates update': onId({
    help: 'Change a template (--data-file)',
    call: ({ client, id, flags }) => client.updateEmailTemplate(id, body<UpdateEmailTemplateRequest>(flags)),
    print: did('Updated email template'),
  }),
  'email templates delete': onId({
    yes: 'deletes the template',
    help: 'Delete an email template (--yes)',
    call: ({ client, id }) => client.deleteEmailTemplate(id),
    print: deleted('email template'),
  }),
  'email templates test': onId({
    yes: 'sends real, charged email',
    help: 'SEND a charged test of a template (--recipient, repeatable; --sender-id; --yes)',
    call: ({ client, id, flags }) =>
      client.testEmailTemplate(id, {
        to: needList(flags.recipient, '--recipient'),
        sender_identity_id: need(flags['sender-id'], '--sender-id'),
      }),
    print: testSent,
  }),
};

const billing: Record<string, ResourceCommand> = {
  'prices list': cursorList(
    'List your prices (--organization-id, --limit, --cursor)',
    ({ client, flags }) => client.listPrices({ ...org(flags), ...paging(flags) }),
    columns(['key', 'KEY'], ['channel', 'CHANNEL'], ['unit', 'UNIT'], ['unit_price', 'PRICE'], ['currency', 'CURRENCY']),
  ),
  'exports list': cursorList(
    'List CSV exports (--type, --organization-id, --limit, --cursor)',
    ({ client, flags }) => client.listExports({ ...org(flags), type: flags.type as never, ...paging(flags) }),
    columns(['id', 'ID'], ['type', 'TYPE'], ['status', 'STATUS'], ['file_name', 'FILE'], ['created_at', 'CREATED']),
  ),
  'exports get': onId({
    help: 'Show one export and, once completed, its download link',
    call: ({ client, id }) => client.getExport(id),
    print: show,
  }),
  'exports create': plain({
    help: 'Ask for a CSV export (--data-file); free',
    call: ({ client, flags }) => client.createExport(body<CreateExportRequest>(flags)),
    print: did('Requested export'),
  }),
};

/** Keyed by the words typed, for example `email domains create`. */
export const RESOURCE_COMMANDS: Record<string, ResourceCommand> = {
  ...signups,
  ...organizations,
  ...brands,
  ...campaigns,
  ...numbers,
  ...domains,
  ...balanceAndLedger,
  ...optOuts,
  ...tollFree,
  ...campaignVerify,
  ...webhooks,
  ...projects,
  ...audience,
  ...segments,
  ...textTemplates,
  ...emailDomainsAndSenders,
  ...emailCampaignsAndTemplates,
  ...billing,
};

/** The next words these commands accept after `prefix`, for usage messages. */
export function subcommandsOf(prefix: string): string[] {
  const words = Object.keys(RESOURCE_COMMANDS)
    .filter((name) => name.startsWith(`${prefix} `))
    .map((name) => name.slice(prefix.length + 1).split(' ')[0]!);
  return [...new Set(words)];
}

const HELP_COLUMN = 33;
const HELP_WIDTH = 80;

/** Laid out like the hand-written entries: name in one column, description wrapped beside it. */
function helpEntry(name: string, command: ResourceCommand): string {
  const usage = command.takesId ? `${name} <id>` : name;
  const lines: string[] = [''];
  for (const word of command.help.split(' ')) {
    const line = lines[lines.length - 1]!;
    if (line && HELP_COLUMN + 2 + line.length + 1 + word.length > HELP_WIDTH) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  const head = usage.length < HELP_COLUMN ? `  ${usage.padEnd(HELP_COLUMN)}` : `  ${usage}\n${' '.repeat(HELP_COLUMN + 2)}`;
  return head + lines.join(`\n${' '.repeat(HELP_COLUMN + 2)}`);
}

export const RESOURCE_HELP = Object.entries(RESOURCE_COMMANDS)
  .map(([name, command]) => helpEntry(name, command))
  .join('\n');
