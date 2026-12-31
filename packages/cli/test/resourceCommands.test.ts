import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { HELP, main, type CliClient, type CliIO } from '../src/cli';
import { RESOURCE_COMMANDS } from '../src/resourceCommands';

const directory = mkdtempSync(join(tmpdir(), 'cli-'));
const dataFile = join(directory, 'body.json');
writeFileSync(dataFile, '{"name":"probe"}');
const BODY = { name: 'probe' };

const page = (data: object[], next_cursor: string | null = null) => ({
  data,
  has_more: next_cursor !== null,
  next_cursor,
});

/** A client that answers any method with `data` and records the calls. */
function fakeClient(data: unknown = {}, charge?: object) {
  const calls: Array<[string, unknown[]]> = [];
  const client = new Proxy(
    {},
    {
      get: (_target, method: string) =>
        vi.fn(async (...args: unknown[]) => {
          calls.push([method, args]);
          return { success: true, data, ...(charge && { charge }) };
        }),
    },
  ) as CliClient;
  return { client, calls };
}

async function run(argv: string[], data: unknown = {}, charge?: object) {
  const { client, calls } = fakeClient(data, charge);
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIO = { out: (text) => out.push(text), err: (text) => err.push(text) };
  const code = await main(argv, { createClient: () => client, io });
  return { code, calls, out: out.join('\n'), err: err.join('\n') };
}

const DOMAIN = { id: 'x', domain: 'mail.example.org', status: 'pending', dns_records: [] };
const SENT = { sent: ['a@example.org'], failed: [], skipped: [], cost: 1 };
const UPLOAD = { id: 'up_1', upload: { method: 'PUT', url: 'https://u', headers: {}, expires_at: 'soon' } };

/** [words typed after the command name, method, arguments, response data] */
type Case = [string, string[], string, unknown[], unknown?];
const file = ['--data-file', dataFile];
const read = (name: string, method: string, data?: unknown): Case => [name, ['id_1'], method, ['id_1'], data];
const write = (name: string, method: string, data?: unknown): Case => [name, file, method, [BODY], data];
const edit = (name: string, method: string): Case => [name, ['id_1', ...file], method, ['id_1', BODY]];
const gone = (name: string, method: string): Case => [name, ['id_1', '--yes'], method, ['id_1']];

const CASES: Case[] = [
  [
    'signup start',
    ['--email', 'a@example.org', '--organization-name', 'Ex', '--first-name', 'Dana', '--last-name', 'Reyes', '--yes'],
    'startSignup',
    [
      {
        email: 'a@example.org',
        organization_name: 'Ex',
        first_name: 'Dana',
        last_name: 'Reyes',
        website: undefined,
        agent_name: undefined,
      },
      { secret: undefined },
    ],
  ],
  ['signup status', ['id_1', '--secret', 's_1'], 'getSignup', ['id_1', 's_1']],
  read('orgs get', 'getOrganization'),
  write('orgs create', 'createOrganization'),
  edit('orgs update', 'updateOrganization'),
  ['brands list', [], 'listBrands', [{ organization_id: undefined }], []],
  read('brands get', 'getBrand'),
  write('brands create', 'createBrand'),
  edit('brands update', 'updateBrand'),
  gone('brands delete', 'deleteBrand'),
  gone('brands submit', 'submitBrand'),
  ['brands vet', ['id_1', '--type', 'external', '--yes'], 'vetBrand', ['id_1', { type: 'external' }]],
  ['campaigns list', [], 'listCampaigns', [{}], []],
  read('campaigns get', 'getCampaign'),
  write('campaigns create', 'createCampaign'),
  edit('campaigns update', 'updateCampaign'),
  gone('campaigns delete', 'deleteCampaign'),
  ['campaigns submit', ['id_1', '--yes'], 'submitCampaign', ['id_1', undefined]],
  gone('campaigns deactivate', 'deactivateCampaign'),
  ['tracking-domains list', [], 'listTrackingDomains', [{}], []],
  ['phone-numbers list', ['--channel', 'toll-free'], 'listPhoneNumbers', [{ channel: 'toll-free' }], []],
  ['toll-free-verifications list', [], 'listTollFreeVerifications', [{}], []],
  read('toll-free-verifications get', 'getTollFreeVerification'),
  write('toll-free-verifications create', 'createTollFreeVerification'),
  edit('toll-free-verifications update', 'updateTollFreeVerification'),
  gone('toll-free-verifications delete', 'deleteTollFreeVerification'),
  gone('toll-free-verifications submit', 'submitTollFreeVerification'),
  ['campaign-verify list', ['--status', 'DRAFT'], 'listCampaignVerifyRequests', [{ status: 'DRAFT' }], page([])],
  read('campaign-verify get', 'getCampaignVerifyRequest'),
  write('campaign-verify create', 'createCampaignVerifyRequest'),
  edit('campaign-verify update', 'updateCampaignVerifyRequest'),
  gone('campaign-verify delete', 'deleteCampaignVerifyRequest'),
  gone('campaign-verify submit', 'submitCampaignVerifyRequest'),
  read('campaign-verify renew', 'renewCampaignVerifyRequest'),
  ['campaign-verify verify-pin', ['id_1', '--pin', '123456'], 'verifyCampaignVerifyRequestPin', ['id_1', { pin: '123456' }]],
  gone('campaign-verify resend-pin', 'resendCampaignVerifyRequestPin'),
  write('webhooks endpoints create', 'createWebhookEndpoint', { id: 'ep_1', secret: 'whsec_x' }),
  edit('webhooks endpoints update', 'updateWebhookEndpoint'),
  gone('webhooks endpoints delete', 'deleteWebhookEndpoint'),
  ['webhooks endpoints rotate-secret', ['id_1', '--yes'], 'rotateWebhookEndpointSecret', ['id_1'], { secret: 's' }],
  ['webhooks endpoints test', ['id_1', '--yes'], 'testWebhookEndpoint', ['id_1'], { delivery_id: 'd' }],
  write('projects estimate', 'estimateProject'),
  read('projects approve', 'approveProject'),
  ['projects reject', ['id_1', '--reason', 'typo'], 'rejectProject', ['id_1', { reason: 'typo' }]],
  gone('projects delete', 'deleteProject'),
  [
    'conversations update',
    ['id_1', '--add-tag', 'a', '--remove-tag', 'b', '--mark-read'],
    'updateConversation',
    ['id_1', { add_tags: ['a'], remove_tags: ['b'], read: true }],
  ],
  ['contact-lists members', ['id_1'], 'listContactListMembers', ['id_1', {}], page([])],
  write('uploads create', 'createUpload', UPLOAD),
  ['people list', ['--phone', '+12025550101'], 'listPeople', [{ phone: '+12025550101' }], page([])],
  ['people timeline', ['id_1', '--limit', '5'], 'listPersonTimeline', ['id_1', { limit: 5 }], page([])],
  ['segments list', [], 'listSegments', [{}], page([])],
  read('segments get', 'getSegment'),
  write('segments preview', 'previewSegment'),
  write('segments create', 'createSegment'),
  edit('segments update', 'updateSegment'),
  gone('segments delete', 'deleteSegment'),
  ['text-templates list', [], 'listTextTemplates', [{}], page([])],
  read('text-templates get', 'getTextTemplate'),
  write('text-templates create', 'createTextTemplate'),
  edit('text-templates update', 'updateTextTemplate'),
  gone('text-templates delete', 'deleteTextTemplate'),
  read('email domains get', 'getEmailDomain', DOMAIN),
  write('email domains create', 'createEmailDomain', DOMAIN),
  read('email domains verify', 'verifyEmailDomain', DOMAIN),
  gone('email domains delete', 'deleteEmailDomain'),
  read('email senders get', 'getEmailSender'),
  write('email senders create', 'createEmailSender'),
  edit('email senders update', 'updateEmailSender'),
  gone('email senders delete', 'deleteEmailSender'),
  edit('email campaigns update', 'updateEmailCampaign'),
  gone('email campaigns delete', 'deleteEmailCampaign'),
  read('email campaigns copy', 'copyEmailCampaign'),
  read('email campaigns approve', 'approveEmailCampaign'),
  [
    'email campaigns test',
    ['id_1', '--recipient', 'a@example.org', '--yes'],
    'testEmailCampaign',
    ['id_1', { to: ['a@example.org'] }],
    SENT,
  ],
  ['email campaigns recipients', ['id_1'], 'listEmailCampaignRecipients', ['id_1', {}], page([])],
  ['email campaigns report', ['id_1'], 'getEmailCampaignReport', ['id_1', {}]],
  edit('email templates update', 'updateEmailTemplate'),
  gone('email templates delete', 'deleteEmailTemplate'),
  [
    'email templates test',
    ['id_1', '--recipient', 'a@example.org', '--sender-id', 's_1', '--yes'],
    'testEmailTemplate',
    ['id_1', { to: ['a@example.org'], sender_identity_id: 's_1' }],
    SENT,
  ],
  ['prices list', [], 'listPrices', [{}], page([])],
  ['exports list', [], 'listExports', [{}], page([])],
  read('exports get', 'getExport'),
  write('exports create', 'createExport'),
  ['phone-numbers available', ['--area-code', '202'], 'listAvailablePhoneNumbers', [{ area_code: '202' }], []],
  ['phone-numbers create', [...file, '--yes'], 'createPhoneNumber', [BODY], []],
  read('phone-numbers get', 'getPhoneNumber'),
  edit('phone-numbers update', 'updatePhoneNumber'),
  gone('phone-numbers delete', 'deletePhoneNumber'),
  ['domains list', ['--purpose', 'link'], 'listDomains', [{ purpose: 'link' }], page([])],
  read('domains get', 'getDomain'),
  ['domains create', [...file, '--yes'], 'createDomain', [BODY]],
  read('domains verify', 'verifyDomain'),
  ['domains delete', ['id_1', '--replacement-id', 'd_2', '--yes'], 'deleteDomain', ['id_1', { replacement_id: 'd_2' }]],
  ['balance get', [], 'getBalance', [{}]],
  ['balance card-link', [], 'createCardLink', []],
  ['balance update', [...file, '--yes'], 'updateBalance', [BODY]],
  [
    'balance add-funds',
    ['--amount', '50.00', '--idempotency-key', 'k_1', '--yes'],
    'addFunds',
    [{ amount: 50 }, { idempotencyKey: 'k_1' }],
  ],
  ['ledger list', ['--type', 'payment'], 'listLedgerEntries', [{ type: 'payment' }], page([])],
  ['invoices list', [], 'listInvoices', [{}], page([])],
  ['opt-outs list', ['--phone', '+12025550101'], 'listOptOuts', [{ phone: '+12025550101' }], page([])],
  write('opt-outs create', 'createOptOut'),
  gone('opt-outs delete', 'deleteOptOut'),
  ['opt-out-groups list', [], 'listOptOutGroups', [{}], page([])],
  write('opt-out-groups create', 'createOptOutGroup'),
  edit('opt-out-groups update', 'updateOptOutGroup'),
  gone('opt-out-groups delete', 'deleteOptOutGroup'),
];

describe('resource commands', () => {
  it('has a case and a help line for every command', () => {
    expect(CASES.map(([name]) => name).sort()).toEqual(Object.keys(RESOURCE_COMMANDS).sort());
    for (const name of Object.keys(RESOURCE_COMMANDS)) expect(HELP).toContain(`  ${name}`);
  });

  it.each(CASES)('%s calls its method', async (name, words, method, args, data) => {
    const result = await run([...name.split(' '), ...words], data);
    expect(result.err).toBe('');
    expect(result.code).toBe(0);
    expect(result.calls).toEqual([[method, args]]);
  });

  // A command whose --yes depends on the request says so by putting it in its case.
  const guarded = CASES.filter(
    ([name, words]) => typeof RESOURCE_COMMANDS[name]!.yes === 'string' || words.includes('--yes'),
  );
  it.each(guarded)('%s does nothing without --yes', async (name, words) => {
    const result = await run([...name.split(' '), ...words.filter((word) => word !== '--yes')]);
    expect(result.code).toBe(2);
    expect(result.err).toContain('--yes');
    expect(result.calls).toEqual([]);
  });

  it('guards every command that charges, sends or deletes', () => {
    const verbs = /(delete|submit|vet|deactivate|test|rotate-secret|resend-pin)$/;
    const unguarded = Object.entries(RESOURCE_COMMANDS)
      .filter(([name, command]) => verbs.test(name) && !command.yes)
      .map(([name]) => name);
    expect(unguarded).toEqual([]);
  });

  it('prints the charge after a paid submit', async () => {
    const charge = { product: 'brand_registration', amount: '4.00', currency: 'USD', status: 'charged' };
    const result = await run(['brands', 'submit', 'br_1', '--yes'], { id: 'br_1', status: 'PENDING' }, charge);
    expect(result.out).toContain('Submitted brand br_1 (status: PENDING).');
    expect(result.out).toContain('Charge: 4.00 USD brand_registration (charged).');
  });

  it('refuses a missing or unreadable body before calling', async () => {
    const list = join(directory, 'list.json');
    writeFileSync(list, '[]');
    for (const words of [[], ['--data-file', list], ['--data-file', join(directory, 'none.json')]]) {
      const result = await run(['brands', 'create', ...words]);
      expect(result.code).toBe(2);
      expect(result.calls).toEqual([]);
    }
  });

  it('lists the subcommands of a group', async () => {
    expect((await run(['brands', 'nope'])).err).toContain('brands <list|get|create|update|delete|submit|vet>');
    expect((await run(['projects', 'nope'])).err).toContain('|estimate|approve|reject|delete>');
  });
});

function bodyFile(name: string, content: object): string {
  const path = join(directory, `${name}.json`);
  writeFileSync(path, JSON.stringify(content));
  return path;
}

describe('money', () => {
  const purchase = { domain: 'example.org', purchase: true, uses: { email: true } };
  const check = bodyFile('check', purchase);
  const buy = bodyFile('buy', { ...purchase, expected_total: '12.00' });

  it.each([
    ['balance add-funds', ['balance', 'add-funds', '--amount', '50', '--yes']],
    ['a domain purchase', ['domains', 'create', '--data-file', buy, '--yes']],
  ])('%s refuses to run without an idempotency key', async (_name, argv) => {
    const result = await run(argv);
    expect(result.code).toBe(2);
    expect(result.err).toContain('requires --idempotency-key');
    expect(result.calls).toEqual([]);
  });

  it('buys with the key given, and not without --yes', async () => {
    const argv = ['domains', 'create', '--data-file', buy, '--idempotency-key', 'k_2'];
    expect((await run(argv)).calls).toEqual([]);
    const result = await run([...argv, '--yes']);
    expect(result.calls).toEqual([['createDomain', [{ ...purchase, expected_total: '12.00' }, { idempotencyKey: 'k_2' }]]]);
  });

  it('lists ended campaigns, and closes a conversation', async () => {
    expect((await run(['campaigns', 'list', '--ended'], [])).calls).toEqual([['listCampaigns', [{ ended: true }]]]);
    const update = ['conversations', 'update', 'cv_1', '--status'];
    expect((await run([...update, 'inactive'])).calls).toEqual([['updateConversation', ['cv_1', { status: 'inactive' }]]]);
    const refused = await run([...update, 'closed']);
    expect(refused.code).toBe(2);
    expect(refused.calls).toEqual([]);
  });

  it('prints the warnings of an added link domain', async () => {
    const added = { ...DOMAIN, warnings: [{ code: 'young_domain', domain: 'example.org', message: 'Registered 3 days ago.' }] };
    const result = await run(['domains', 'create', ...file, '--yes'], added);
    expect(result.out).toContain('Warning: Registered 3 days ago.');
  });

  it('prices a domain without --yes or a key, and says nothing was bought', async () => {
    const quote = { domain: 'example.org', status: 'quote', total: '12.00' };
    const result = await run(['domains', 'create', '--data-file', check], quote);
    expect(result.calls).toEqual([['createDomain', [purchase]]]);
    expect(result.out).toContain('nothing was bought or charged');
    expect(result.out).toContain('"expected_total": "12.00"');
  });

  it('keeps a key off a price check', async () => {
    const result = await run(['domains', 'create', '--data-file', check, '--idempotency-key', 'k']);
    expect(result.code).toBe(2);
    expect(result.calls).toEqual([]);
  });

  it.each(['0', '-5', '1e3', '0x10', '5.001', 'ten'])('refuses --amount=%s', async (amount) => {
    const result = await run(['balance', 'add-funds', `--amount=${amount}`, '--idempotency-key', 'k', '--yes']);
    expect(result.code).toBe(2);
    expect(result.calls).toEqual([]);
  });

  it('needs --yes to reactivate a parked number, and prints the charge', async () => {
    const argv = ['phone-numbers', 'update', 'pn_1', '--data-file', bodyFile('unpark', { parked: false })];
    expect((await run(argv)).calls).toEqual([]);
    const charge = { product: 'phone_number_rental', amount: '1.00', currency: 'USD', status: 'charged' };
    const result = await run([...argv, '--yes'], { id: 'pn_1' }, charge);
    expect(result.out).toContain('Charge: 1.00 USD phone_number_rental (charged).');
  });

  it('passes an idempotency key to a number order', async () => {
    const result = await run(['phone-numbers', 'create', ...file, '--idempotency-key', 'k_3', '--yes'], []);
    expect(result.calls).toEqual([['createPhoneNumber', [BODY, { idempotencyKey: 'k_3' }]]]);
  });
});

describe('generate email-template', () => {
  it('sends the brief, colors, source HTML and key', async () => {
    const html = join(directory, 'email.html');
    writeFileSync(html, '<p>Hi</p>');
    const result = await run([
      'generate', 'email-template', '--brief', 'Invite', '--primary-color', '#112233', '--source-html-file', html,
      '--organization-id', 'o_1', '--idempotency-key', 'k_4', '--json',
    ]);
    expect(result.code).toBe(0);
    expect(result.calls).toEqual([
      [
        'createGeneration',
        [
          {
            kind: 'email_template',
            brief: 'Invite',
            brand_colors: { primary: '#112233' },
            source_html: '<p>Hi</p>',
            organization_id: 'o_1',
          },
          { idempotencyKey: 'k_4' },
        ],
      ],
    ]);
  });

  it('refuses an email without a key of the caller, before anything is charged', async () => {
    const result = await run(['generate', 'email-template', '--brief', 'Invite', '--json']);
    expect(result.code).toBe(2);
    expect(result.err).toContain('--idempotency-key');
    expect(result.calls).toEqual([]);
  });

  it('refuses without --json, before anything is charged', async () => {
    const result = await run(['generate', 'email-template', '--brief', 'Invite']);
    expect(result.code).toBe(2);
    expect(result.calls).toEqual([]);
  });
});

describe('--base-url', () => {
  async function requested(argv: string[], env: NodeJS.ProcessEnv): Promise<string> {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ success: true, data: [] })));
    vi.stubGlobal('fetch', fetch);
    const io: CliIO = { out: () => {}, err: () => {} };
    await main(['orgs', 'list', ...argv], { io, env: { POLITICAL_COMMS_API_KEY: 'pc_test', ...env } });
    vi.unstubAllGlobals();
    return String((fetch.mock.calls as unknown[][])[0]![0]);
  }

  const env = { POLITICAL_COMMS_BASE_URL: 'https://env.example.org/v1' };

  it('takes the flag over the variable, then the variable, then the default', async () => {
    const flag = ['--base-url', 'https://flag.example.org/v1/'];
    expect(await requested(flag, env)).toBe('https://flag.example.org/v1/organizations');
    expect(await requested([], env)).toBe('https://env.example.org/v1/organizations');
    expect(await requested([], { POLITICAL_COMMS_BASE_URL: '' })).toBe(
      'https://api.politicalcomms.com/v1/organizations',
    );
  });
});

describe('paging whole lists', () => {
  it.each([
    ['orgs', 'listOrganizationsPage'],
    ['projects', 'listProjectsPage'],
    ['contact-lists', 'listContactListsPage'],
    ['tags', 'listTagsPage'],
    ['media', 'listMediaPage'],
    ['brands', 'listBrandsPage'],
    ['campaigns', 'listCampaignsPage'],
    ['tracking-domains', 'listTrackingDomainsPage'],
    ['phone-numbers', 'listPhoneNumbersPage'],
    ['toll-free-verifications', 'listTollFreeVerificationsPage'],
  ])('%s list --limit reads one page', async (group, method) => {
    const result = await run([group, 'list', '--limit', '2'], page([{ id: 'row_1' }], 'cur_2'));
    expect(result.calls.map(([name]) => name)).toEqual([method]);
    expect(result.calls[0]![1][0]).toMatchObject({ limit: 2 });
    expect(result.out).toContain('row_1');
    expect(result.out).toContain('More: --cursor cur_2');
  });
});

describe('fields a --data-file passes through', () => {
  it.each([
    [
      'phone-numbers update',
      'updatePhoneNumber',
      {
        optout_reply_prefix: 'Bye.',
        optout_reply_suffix: null,
        optout_keywords: ['ENOUGH'],
        optin_reply_prefix: null,
        optin_reply_suffix: 'Back.',
        optin_keywords: [],
      },
    ],
    ['webhooks endpoints update', 'updateWebhookEndpoint', { event_types: ['export.status_changed'] }],
  ])('%s', async (name, method, body) => {
    const path = join(directory, `${method}.json`);
    writeFileSync(path, JSON.stringify(body));
    const result = await run([...name.split(' '), 'id_1', '--data-file', path]);
    expect(result.code).toBe(0);
    expect(result.calls).toEqual([[method, ['id_1', body]]]);
  });
});

describe('signup start', () => {
  it('tells the caller to give the person the code', async () => {
    const argv = ['signup', 'start', '--email', 'a@example.org', '--organization-name', 'Ex'];
    const result = await run([...argv, '--first-name', 'Dana', '--last-name', 'Reyes', '--yes'], {
      user_code: 'K7QM-4XWD',
    });
    expect(result.out).toContain('Give this code to the person: K7QM-4XWD');
  });
});
