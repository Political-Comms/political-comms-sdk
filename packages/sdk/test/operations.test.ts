import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PoliticalCommsClient } from '../src/index';
import type { ApiResponse, BrandStatusChangedEvent, UpdateEmailCampaignRequest, VetBrandRequest } from '../src/index';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE = 'https://api.politicalcomms.com/v1';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup(...responses: Array<() => Response>) {
  const queue = [...responses];
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
    (queue.shift() ?? (() => reply(200, { success: true, data: { id: 'x_1' } })))(),
  );
  const client = new PoliticalCommsClient({ apiKey: 'pc_live_test', fetch: fetchMock as unknown as typeof fetch });
  const call = (i = 0) => {
    const [url, init] = fetchMock.mock.calls[i]!;
    return {
      url,
      method: init.method,
      headers: init.headers as Record<string, string>,
      body: init.body === undefined ? undefined : (JSON.parse(init.body as string) as unknown),
    };
  };
  return { client, fetchMock, call };
}

type Case = [
  name: string,
  run: (client: PoliticalCommsClient) => Promise<ApiResponse<unknown>>,
  request: string,
  body?: unknown,
];

const rules = { operations: [{ type: 'list_all' as const, source_list_id: 'cl_1' }] };
const page = { limit: 2, cursor: 'c_1' };

const READS: Case[] = [
  ['getOrganization', (c) => c.getOrganization('org/1'), 'GET /organizations/org%2F1'],
  ['getBrand', (c) => c.getBrand('b/1'), 'GET /brands/b%2F1'],
  ['getCampaign', (c) => c.getCampaign('ca_1'), 'GET /campaigns/ca_1'],
  [
    'listCampaignVerifyRequests',
    (c) => c.listCampaignVerifyRequests({ status: 'PIN_SENT', organization_id: 'org_1', ...page }),
    'GET /campaign-verify-requests?status=PIN_SENT&organization_id=org_1&limit=2&cursor=c_1',
  ],
  ['getCampaignVerifyRequest', (c) => c.getCampaignVerifyRequest('cv_1'), 'GET /campaign-verify-requests/cv_1'],
  [
    'listContactListMembers',
    (c) => c.listContactListMembers('cl_1', { channel: 'email', ...page }),
    'GET /contact-lists/cl_1/members?channel=email&limit=2&cursor=c_1',
  ],
  ['listPeople', (c) => c.listPeople({ phone: '+12025550123' }), 'GET /people?phone=%2B12025550123'],
  ['listPersonTimeline', (c) => c.listPersonTimeline('pe_1', page), 'GET /people/pe_1/timeline?limit=2&cursor=c_1'],
  [
    'listSegments',
    (c) => c.listSegments({ channel: 'text', organization_id: 'org_1' }),
    'GET /segments?channel=text&organization_id=org_1',
  ],
  ['getSegment', (c) => c.getSegment('sg_1'), 'GET /segments/sg_1'],
  [
    'listTextTemplates',
    (c) => c.listTextTemplates({ type: 'survey', search: 'gotv' }),
    'GET /text-templates?type=survey&search=gotv',
  ],
  ['getTextTemplate', (c) => c.getTextTemplate('tt_1'), 'GET /text-templates/tt_1'],
  ['listPrices', (c) => c.listPrices({ organization_id: 'org_1' }), 'GET /prices?organization_id=org_1'],
  ['listExports', (c) => c.listExports({ type: 'ledger' }), 'GET /exports?type=ledger'],
  ['getExport', (c) => c.getExport('ex_1'), 'GET /exports/ex_1'],
  [
    'listAvailablePhoneNumbers',
    (c) => c.listAvailablePhoneNumbers({ type: 'toll_free', area_code: '833', limit: 5 }),
    'GET /phone-numbers/available?type=toll_free&area_code=833&limit=5',
  ],
  ['getPhoneNumber', (c) => c.getPhoneNumber('pn/1'), 'GET /phone-numbers/pn%2F1'],
  ['getBalance', (c) => c.getBalance({ organization_id: 'org_1' }), 'GET /balance?organization_id=org_1'],
  [
    'listLedgerEntries',
    (c) => c.listLedgerEntries({ type: 'payment', from: '2026-01-01', ...page }),
    'GET /ledger?type=payment&from=2026-01-01&limit=2&cursor=c_1',
  ],
  ['listInvoices', (c) => c.listInvoices(page), 'GET /invoices?limit=2&cursor=c_1'],
  ['listOptOuts', (c) => c.listOptOuts({ phone: '+12025550143' }), 'GET /opt-outs?phone=%2B12025550143'],
  ['listOptOutGroups', (c) => c.listOptOutGroups(page), 'GET /opt-out-groups?limit=2&cursor=c_1'],
  ['listDomains', (c) => c.listDomains({ purpose: 'registration' }), 'GET /domains?purpose=registration'],
  ['getDomain', (c) => c.getDomain('dm/1'), 'GET /domains/dm%2F1'],
  [
    'listEmailCampaignRecipients',
    (c) => c.listEmailCampaignRecipients('ec_1', { status: 'not_sent' }),
    'GET /email/campaigns/ec_1/recipients?status=not_sent',
  ],
  [
    'getEmailCampaignReport',
    (c) => c.getEmailCampaignReport('ec_1', { sections: 'links,bounces' }),
    'GET /email/campaigns/ec_1/report?sections=links%2Cbounces',
  ],
];

const orgBody = { name: 'Field', contact_first_name: 'Dana', contact_last_name: 'Reyes', contact_email: 'd@example.org' };
const campaignBody = { brand_id: 'b_1', name: 'Updates', use_case: 'POLITICAL' as const };
const cvBody = {
  name: 'Smith for Senate',
  general_campaign_email: 'info@example.org',
  committee_type: 'S' as const,
  campaign_locale: 'federal' as const,
};
const senderBody = { email_domain_id: 'ed_1', from_local_part: 'news', from_name: 'Smith', reply_to: 'r@example.org' };
const uploadBody = {
  purpose: 'contact_file' as const,
  filename: 'a.csv',
  content_type: 'text/csv' as const,
  size_bytes: 10,
};
const segmentBody = { channel: 'text' as const, name: 'Donors', rules };
const templateBody = { type: 'broadcast' as const, name: 'GOTV', content: { message_text: 'Vote' } };
const estimateBody = { protocol: 'sms' as const, message_text: 'Hi', contact_list_ids: ['cl_1'] };
const webhookBody = { name: 'Main', url: 'https://example.org/h', event_types: ['brand.status_changed' as const] };
const testBody = { to: ['a@example.org'] };

const WRITES: Case[] = [
  ['createOrganization', (c) => c.createOrganization(orgBody), 'POST /organizations', orgBody],
  [
    'updateOrganization',
    (c) => c.updateOrganization('org_1', { branding: { logo_media_id: null } }),
    'PATCH /organizations/org_1',
    { branding: { logo_media_id: null } },
  ],
  ['createBrand', (c) => c.createBrand({ company_name: 'Smith' }), 'POST /brands', { company_name: 'Smith' }],
  ['updateBrand', (c) => c.updateBrand('b_1', { notes: 'x' }), 'PATCH /brands/b_1', { notes: 'x' }],
  ['submitBrand', (c) => c.submitBrand('b_1'), 'POST /brands/b_1/submit'],
  ['vetBrand', (c) => c.vetBrand('b_1', { type: 'external' }), 'POST /brands/b_1/vet', { type: 'external' }],
  ['createCampaign', (c) => c.createCampaign(campaignBody), 'POST /campaigns', campaignBody],
  [
    'updateCampaign',
    (c) => c.updateCampaign('ca_1', { optout_keywords: ['QUITS'], optin_reply_prefix: null }),
    'PATCH /campaigns/ca_1',
    { optout_keywords: ['QUITS'], optin_reply_prefix: null },
  ],
  ['submitCampaign', (c) => c.submitCampaign('ca_1'), 'POST /campaigns/ca_1/submit'],
  [
    'submitCampaign with an appeal',
    (c) => c.submitCampaign('ca_1', { appeal_reason: 'Fixed the samples' }),
    'POST /campaigns/ca_1/submit',
    { appeal_reason: 'Fixed the samples' },
  ],
  ['deactivateCampaign', (c) => c.deactivateCampaign('ca_1'), 'POST /campaigns/ca_1/deactivate'],
  [
    'createTollFreeVerification',
    (c) => c.createTollFreeVerification({ name: 'TF', use_case: 'Political' }),
    'POST /toll-free-verifications',
    { name: 'TF', use_case: 'Political' },
  ],
  [
    'updateTollFreeVerification',
    (c) => c.updateTollFreeVerification('tf_1', { privacy_policy_url: null }),
    'PATCH /toll-free-verifications/tf_1',
    { privacy_policy_url: null },
  ],
  ['submitTollFreeVerification', (c) => c.submitTollFreeVerification('tf_1'), 'POST /toll-free-verifications/tf_1/submit'],
  [
    'createCampaignVerifyRequest',
    (c) => c.createCampaignVerifyRequest(cvBody),
    'POST /campaign-verify-requests',
    cvBody,
  ],
  [
    'createCampaignVerifyRequest from a token',
    (c) => c.createCampaignVerifyRequest({ token: 'cv|1', brand_id: 'b_1' }),
    'POST /campaign-verify-requests',
    { token: 'cv|1', brand_id: 'b_1' },
  ],
  [
    'updateCampaignVerifyRequest',
    (c) => c.updateCampaignVerifyRequest('cv_1', { locality: null }),
    'PATCH /campaign-verify-requests/cv_1',
    { locality: null },
  ],
  ['submitCampaignVerifyRequest', (c) => c.submitCampaignVerifyRequest('cv_1'), 'POST /campaign-verify-requests/cv_1/submit'],
  ['renewCampaignVerifyRequest', (c) => c.renewCampaignVerifyRequest('cv_1'), 'POST /campaign-verify-requests/cv_1/renew'],
  [
    'verifyCampaignVerifyRequestPin',
    (c) => c.verifyCampaignVerifyRequestPin('cv_1', { pin: '123456' }),
    'POST /campaign-verify-requests/cv_1/verify-pin',
    { pin: '123456' },
  ],
  [
    'resendCampaignVerifyRequestPin',
    (c) => c.resendCampaignVerifyRequestPin('cv_1'),
    'POST /campaign-verify-requests/cv_1/resend-pin',
  ],
  ['createUpload', (c) => c.createUpload(uploadBody), 'POST /uploads', uploadBody],
  ['createSegment', (c) => c.createSegment(segmentBody), 'POST /segments', segmentBody],
  ['previewSegment', (c) => c.previewSegment({ channel: 'text', rules }), 'POST /segments/preview', { channel: 'text', rules }],
  ['updateSegment', (c) => c.updateSegment('sg_1', { name: 'New' }), 'PATCH /segments/sg_1', { name: 'New' }],
  ['estimateProject', (c) => c.estimateProject(estimateBody), 'POST /projects/estimate', estimateBody],
  ['approveProject', (c) => c.approveProject('pr_1'), 'POST /projects/pr_1/approve'],
  ['rejectProject', (c) => c.rejectProject('pr_1', { reason: 'Typo' }), 'POST /projects/pr_1/reject', { reason: 'Typo' }],
  ['createTextTemplate', (c) => c.createTextTemplate(templateBody), 'POST /text-templates', templateBody],
  [
    'updateTextTemplate',
    (c) => c.updateTextTemplate('tt_1', { description: null }),
    'PATCH /text-templates/tt_1',
    { description: null },
  ],
  [
    'updateConversation',
    (c) => c.updateConversation('cn/1', { add_tags: ['VIP'], read: true }),
    'PATCH /conversations/cn%2F1',
    { add_tags: ['VIP'], read: true },
  ],
  [
    'updateConversation to close',
    (c) => c.updateConversation('cn_1', { status: 'inactive' }),
    'PATCH /conversations/cn_1',
    { status: 'inactive' },
  ],
  [
    'replyToConversation as a check',
    (c) => c.replyToConversation('cn_1', { text: 'Hi', check_only: true }),
    'POST /conversations/cn_1/messages',
    { text: 'Hi', check_only: true },
  ],
  [
    'createExport',
    (c) => c.createExport({ type: 'project_results', project_id: 'pr_1', file: 'responses' }),
    'POST /exports',
    { type: 'project_results', project_id: 'pr_1', file: 'responses' },
  ],
  ['createWebhookEndpoint', (c) => c.createWebhookEndpoint(webhookBody), 'POST /webhook-endpoints', webhookBody],
  [
    'updateWebhookEndpoint',
    (c) => c.updateWebhookEndpoint('we_1', { enabled: true }),
    'PATCH /webhook-endpoints/we_1',
    { enabled: true },
  ],
  ['rotateWebhookEndpointSecret', (c) => c.rotateWebhookEndpointSecret('we_1'), 'POST /webhook-endpoints/we_1/rotate-secret'],
  ['testWebhookEndpoint', (c) => c.testWebhookEndpoint('we_1'), 'POST /webhook-endpoints/we_1/test'],
  ['createEmailDomain', (c) => c.createEmailDomain({ domain: 'example.org' }), 'POST /email/domains', { domain: 'example.org' }],
  ['verifyEmailDomain', (c) => c.verifyEmailDomain('ed_1'), 'POST /email/domains/ed_1/verify'],
  ['createEmailSender', (c) => c.createEmailSender(senderBody), 'POST /email/senders', senderBody],
  ['updateEmailSender', (c) => c.updateEmailSender('es_1', { status: 'active' }), 'PATCH /email/senders/es_1', { status: 'active' }],
  [
    'updateEmailCampaign',
    (c) => c.updateEmailCampaign('ec_1', { segment_id: null, sequence: null }),
    'PATCH /email/campaigns/ec_1',
    { segment_id: null, sequence: null },
  ],
  ['copyEmailCampaign', (c) => c.copyEmailCampaign('ec_1'), 'POST /email/campaigns/ec_1/copy'],
  ['testEmailCampaign', (c) => c.testEmailCampaign('ec_1', testBody), 'POST /email/campaigns/ec_1/test', testBody],
  ['approveEmailCampaign', (c) => c.approveEmailCampaign('ec_1'), 'POST /email/campaigns/ec_1/approve'],
  [
    'updateEmailTemplate',
    (c) => c.updateEmailTemplate('et_1', { name: 'New' }),
    'PATCH /email/templates/et_1',
    { name: 'New' },
  ],
  [
    'testEmailTemplate',
    (c) => c.testEmailTemplate('et_1', { ...testBody, sender_identity_id: 'es_1' }),
    'POST /email/templates/et_1/test',
    { ...testBody, sender_identity_id: 'es_1' },
  ],
  [
    'createPhoneNumber',
    (c) => c.createPhoneNumber({ numbers: ['+12025550143'] }),
    'POST /phone-numbers',
    { numbers: ['+12025550143'] },
  ],
  [
    'updatePhoneNumber',
    (c) => c.updatePhoneNumber('pn_1', { description: null }),
    'PATCH /phone-numbers/pn_1',
    { description: null },
  ],
  [
    'updatePhoneNumber',
    (c) =>
      c.updatePhoneNumber('pn_1', {
        optout_reply_prefix: 'Bye.',
        optout_reply_suffix: null,
        optout_keywords: ['ENOUGH'],
        optin_reply_prefix: null,
        optin_reply_suffix: 'Back.',
        optin_keywords: [],
      }),
    'PATCH /phone-numbers/pn_1',
    {
      optout_reply_prefix: 'Bye.',
      optout_reply_suffix: null,
      optout_keywords: ['ENOUGH'],
      optin_reply_prefix: null,
      optin_reply_suffix: 'Back.',
      optin_keywords: [],
    },
  ],
  [
    'updateWebhookEndpoint',
    (c) => c.updateWebhookEndpoint('we_1', { event_types: ['export.status_changed'] }),
    'PATCH /webhook-endpoints/we_1',
    { event_types: ['export.status_changed'] },
  ],
  [
    'updateBalance',
    (c) => c.updateBalance({ auto_recharge: { enabled: false } }),
    'PATCH /balance',
    { auto_recharge: { enabled: false } },
  ],
  [
    'createOptOut',
    (c) => c.createOptOut({ conversation_id: 'cn_1' }),
    'POST /opt-outs',
    { conversation_id: 'cn_1' },
  ],
  ['createOptOutGroup', (c) => c.createOptOutGroup({ name: 'Smith' }), 'POST /opt-out-groups', { name: 'Smith' }],
  [
    'updateOptOutGroup',
    (c) => c.updateOptOutGroup('og_1', { members: [] }),
    'PATCH /opt-out-groups/og_1',
    { members: [] },
  ],
  [
    'createDomain',
    (c) => c.createDomain({ domain: 'go.example.org', purpose: 'link' }),
    'POST /domains',
    { domain: 'go.example.org', purpose: 'link' },
  ],
  ['verifyDomain', (c) => c.verifyDomain('dm_1'), 'POST /domains/dm_1/verify'],
];

type Deleter = (client: PoliticalCommsClient, idempotencyKey?: string) => Promise<ApiResponse<unknown>>;
const DELETES: Array<[name: string, run: Deleter, path: string]> = [
  ['deleteBrand', (c, k) => c.deleteBrand('x/1', { idempotencyKey: k }), '/brands'],
  ['deleteCampaign', (c, k) => c.deleteCampaign('x/1', { idempotencyKey: k }), '/campaigns'],
  ['deleteTollFreeVerification', (c, k) => c.deleteTollFreeVerification('x/1', { idempotencyKey: k }), '/toll-free-verifications'],
  ['deleteCampaignVerifyRequest', (c, k) => c.deleteCampaignVerifyRequest('x/1', { idempotencyKey: k }), '/campaign-verify-requests'],
  ['deletePhoneNumber', (c, k) => c.deletePhoneNumber('x/1', { idempotencyKey: k }), '/phone-numbers'],
  ['deleteOptOut', (c, k) => c.deleteOptOut('x/1', { idempotencyKey: k }), '/opt-outs'],
  ['deleteOptOutGroup', (c, k) => c.deleteOptOutGroup('x/1', { idempotencyKey: k }), '/opt-out-groups'],
  ['deleteDomain', (c, k) => c.deleteDomain('x/1', {}, { idempotencyKey: k }), '/domains'],
  ['deleteSegment', (c, k) => c.deleteSegment('x/1', { idempotencyKey: k }), '/segments'],
  ['deleteProject', (c, k) => c.deleteProject('x/1', { idempotencyKey: k }), '/projects'],
  ['deleteTextTemplate', (c, k) => c.deleteTextTemplate('x/1', { idempotencyKey: k }), '/text-templates'],
  ['deleteWebhookEndpoint', (c, k) => c.deleteWebhookEndpoint('x/1', { idempotencyKey: k }), '/webhook-endpoints'],
  ['deleteEmailDomain', (c, k) => c.deleteEmailDomain('x/1', { idempotencyKey: k }), '/email/domains'],
  ['deleteEmailSender', (c, k) => c.deleteEmailSender('x/1', { idempotencyKey: k }), '/email/senders'],
  ['deleteEmailCampaign', (c, k) => c.deleteEmailCampaign('x/1', { idempotencyKey: k }), '/email/campaigns'],
  ['deleteEmailTemplate', (c, k) => c.deleteEmailTemplate('x/1', { idempotencyKey: k }), '/email/templates'],
];

describe('operations', () => {
  it.each(READS)('%s', async (_name, run, request) => {
    const { client, call } = setup();
    expect((await run(client)).data).toEqual({ id: 'x_1' });
    const sent = call();
    expect(`${sent.method} ${sent.url.slice(BASE.length)}`).toBe(request);
    expect(sent.body).toBeUndefined();
    expect(sent.headers['Idempotency-Key']).toBeUndefined();
  });

  it.each(WRITES)('%s', async (_name, run, request, body) => {
    const { client, call } = setup();
    expect((await run(client)).data).toEqual({ id: 'x_1' });
    const sent = call();
    expect(`${sent.method} ${sent.url.slice(BASE.length)}`).toBe(request);
    expect(sent.body).toEqual(body);
    expect(sent.headers['Idempotency-Key']).toMatch(UUID_RE);
  });

  it.each(DELETES)('%s', async (_name, run, path) => {
    const { client, call } = setup();
    await run(client);
    await run(client, 'key-1');
    expect([call().method, call().url, call().body]).toEqual(['DELETE', `${BASE}${path}/x%2F1`, undefined]);
    expect(call(0).headers['Idempotency-Key']).toBeUndefined();
    expect(call(1).headers['Idempotency-Key']).toBe('key-1');
  });

  it('passes a caller key on every write that charges or sends', async () => {
    const { client, call } = setup();
    const key = { idempotencyKey: 'pay-1' };
    await client.submitBrand('x_1', key);
    await client.vetBrand('x_1', { type: 'external' }, key);
    await client.submitCampaign('x_1', undefined, key);
    await client.submitCampaignVerifyRequest('x_1', key);
    await client.testEmailCampaign('x_1', testBody, key);
    await client.testEmailTemplate('x_1', { ...testBody, sender_identity_id: 'es_1' }, key);
    for (let i = 0; i < 6; i++) expect(call(i).headers['Idempotency-Key']).toBe('pay-1');
  });

  it('sends the caller key on added funds and a domain purchase', async () => {
    const { client, call } = setup();
    await client.addFunds({ amount: 25 }, { idempotencyKey: 'funds-2026-0001' });
    await client.createDomain(
      { domain: 'example.org', purchase: true, uses: { link: 'go' }, expected_total: '20.00' },
      { idempotencyKey: 'domain-2026-0001' },
    );
    expect([0, 1].map((i) => call(i).headers['Idempotency-Key'])).toEqual(['funds-2026-0001', 'domain-2026-0001']);
    expect(call(0).url).toBe(`${BASE}/balance/add-funds`);
    expect(call(0).body).toEqual({ amount: 25 });
  });

  it('sends an email generation under the caller key', async () => {
    const { client, call } = setup();
    const body = { kind: 'email_template', brief: 'Early vote reminder' } as const;
    await client.createGeneration(body, { idempotencyKey: 'email-2026-0001' });
    expect(`${call().method} ${call().url.slice(BASE.length)}`).toBe('POST /generations');
    expect(call().body).toEqual(body);
    expect(call().headers['Idempotency-Key']).toBe('email-2026-0001');
  });

  it('requires a key at compile time where money moves', () => {
    const client = {} as PoliticalCommsClient;
    const unkeyed = () => [
      // @ts-expect-error adding funds needs your own key
      client.addFunds({ amount: 25 }),
      // @ts-expect-error a purchase needs your own key
      client.createDomain({ domain: 'example.org', purchase: true, uses: { email: true }, expected_total: 20 }),
      client.createDomain({ domain: 'example.org', purchase: true, uses: { email: true } }),
    ];
    expect(unkeyed).toBeTypeOf('function');
  });

  it('refuses to pay without a caller key at run time too, before anything is sent', async () => {
    const { client, fetchMock } = setup();
    const plain = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    expect(() => plain.addFunds!({ amount: 25 })).toThrow(/idempotencyKey of your own/);
    expect(() =>
      plain.createDomain!({ domain: 'example.org', purchase: true, uses: { email: true }, expected_total: 20 }),
    ).toThrow(/idempotencyKey of your own/);
    expect(() => client.createGeneration({ kind: 'email_template', brief: 'Early vote reminder' })).toThrow(
      /idempotencyKey of your own/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    await client.createDomain({ domain: 'example.org', purchase: true, uses: { email: true } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns the charge beside the data', async () => {
    const charge = { product: 'brand_registration', amount: '4.50', currency: 'USD', status: 'charged' };
    const { client } = setup(() => reply(200, { success: true, data: { id: 'b_1', status: 'OK' }, charge }));
    const result = await client.submitBrand('b_1');
    expect(result.data.status).toBe('OK');
    expect(result.charge?.amount).toBe('4.50');
  });
});

describe('fields and filters added to existing operations', () => {
  it('imports an uploaded file with field_mapping', async () => {
    const { client, call } = setup();
    const body = {
      upload_id: 'up_1',
      list_name: 'Donors',
      field_mapping: [{ column: 'Cell', field: 'phone' as const }, { column: 'Gift', field: 'custom' as const, name: 'gift' }],
    };
    await client.importContactList(body);
    expect(call().body).toEqual(body);
  });

  it('sends organization_id on the email and webhook lists', async () => {
    const { client, call } = setup();
    await client.listEmailDomains({ organization_id: 'org_1' });
    await client.listEmailSenders({ organization_id: 'org_1' });
    await client.listEmailCampaigns({ organization_id: 'org_1' });
    await client.listEmailTemplates({ organization_id: 'org_1' });
    await client.listWebhookEndpoints({ organization_id: 'org_1' });
    for (let i = 0; i < 5; i++) expect(call(i).url).toMatch(/\?organization_id=org_1$/);
  });

  it('filters conversations by reply labels', async () => {
    const { client, call } = setup();
    await client.listConversations({ reply_reaction: 'question', reply_issue: 'healthcare', reply_leaning: 'support' });
    expect(call().url).toBe(
      `${BASE}/conversations?reply_reaction=question&reply_issue=healthcare&reply_leaning=support`,
    );
  });

  it('refuses invalid bodies at compile time', () => {
    // @ts-expect-error an existing token must be named
    const vet: VetBrandRequest = { type: 'existing' };
    // @ts-expect-error a follow-up waits days or hours, not both
    const step: UpdateEmailCampaignRequest = { sequence: { steps: [{ id: 's', template_id: 't', delay_days: 1, delay_hours: 1 }] } };
    const event = {} as BrandStatusChangedEvent;
    const status: 'DRAFT' | 'REGISTRATION_PENDING' | 'OK' | 'REGISTRATION_FAILED' | undefined =
      event.data?.payload.brand.status;
    expect([vet, step, status]).toHaveLength(3);
  });
});

describe('paging', () => {
  const PAGES: Array<[name: string, run: (c: PoliticalCommsClient, q?: { cursor: string }) => Promise<unknown>, path: string]> = [
    ['listOrganizationsPage', (c, q) => c.listOrganizationsPage(q), '/organizations'],
    ['listBrandsPage', (c, q) => c.listBrandsPage(q), '/brands'],
    ['listCampaignsPage', (c, q) => c.listCampaignsPage(q), '/campaigns'],
    ['listTrackingDomainsPage', (c, q) => c.listTrackingDomainsPage(q), '/tracking-domains'],
    ['listPhoneNumbersPage', (c, q) => c.listPhoneNumbersPage(q), '/phone-numbers'],
    ['listTollFreeVerificationsPage', (c, q) => c.listTollFreeVerificationsPage(q), '/toll-free-verifications'],
    ['listContactListsPage', (c, q) => c.listContactListsPage(q), '/contact-lists'],
    ['listTagsPage', (c, q) => c.listTagsPage(q), '/tags'],
    ['listMediaPage', (c, q) => c.listMediaPage(q), '/media'],
    ['listProjectsPage', (c, q) => c.listProjectsPage(q), '/projects'],
  ];

  it.each(PAGES)('%s starts at the first page and passes a cursor on', async (_name, run, path) => {
    const { client, call } = setup();
    await run(client);
    await run(client, { cursor: 'c_2' });
    expect(call(0).url).toBe(`${BASE}${path}?cursor=start`);
    expect(call(1).url).toBe(`${BASE}${path}?cursor=c_2`);
  });

  it('listBrands still asks for the whole array', async () => {
    const { client, call } = setup();
    await client.listBrands({ organization_id: 'org_1' });
    expect(call().url).toBe(`${BASE}/brands?organization_id=org_1`);
  });

  const pageOf = (ids: string[], next: string | null) => () =>
    reply(200, { success: true, data: { data: ids.map((id) => ({ id })), has_more: next !== null, next_cursor: next } });

  it('paginate walks every page of an array list with its filters', async () => {
    const { client, call, fetchMock } = setup(pageOf(['b_1', 'b_2'], 'c_2'), pageOf([], 'c_3'), pageOf(['b_3'], null));
    const ids: Array<string | undefined> = [];
    for await (const brand of client.paginate(client.listBrandsPage, { organization_id: 'org_1', limit: 2 })) {
      ids.push(brand.id);
    }
    expect(ids).toEqual(['b_1', 'b_2', 'b_3']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect([0, 1, 2].map((i) => new URL(call(i).url).searchParams.get('cursor'))).toEqual(['start', 'c_2', 'c_3']);
    expect(call(2).url).toContain('organization_id=org_1&limit=2');
  });

  // The type check is the test: each expect-error fails it when the call starts to compile.
  it('paginate takes its filters from the list method', async () => {
    const { client, call } = setup(...Array.from({ length: 5 }, () => pageOf([], null)));
    const drain = async (rows: AsyncGenerator<unknown>) => void (await rows.next());
    await drain(client.paginate(client.listBrandsPage, { organization_id: 'org_1' }));
    await drain(client.paginate(client.listLedgerEntries, { type: 'usage' }));
    // @ts-expect-error not a filter of listBrandsPage
    await drain(client.paginate(client.listBrandsPage, { brand: 'b_1' }));
    // @ts-expect-error still not one beside a known field
    await drain(client.paginate(client.listBrandsPage, { brand: 'b_1', limit: 2 }));
    // @ts-expect-error not a ledger entry type
    await drain(client.paginate(client.listLedgerEntries, { type: 'usages' }));
    expect(call(0).url).toBe(`${BASE}/brands?organization_id=org_1&cursor=start`);
    expect(call(1).url).toBe(`${BASE}/ledger?type=usage`);
  });

  it('listCampaigns and getWebhookEndpoint send their new filters', async () => {
    const { client, call } = setup();
    await client.listCampaigns({ ended: true });
    await client.getWebhookEndpoint('we_1', { deliveries: 'failed' });
    expect(call(0).url).toBe(`${BASE}/campaigns?ended=true`);
    expect(call(1).url).toBe(`${BASE}/webhook-endpoints/we_1?deliveries=failed`);
  });

  it('paginate works on a cursor list and on a list under an id, and stops fetching when the caller stops', async () => {
    const { client, call, fetchMock } = setup(pageOf(['s_1'], null), pageOf(['m_1', 'm_2'], 'c_2'));
    for await (const segment of client.paginate(client.listSegments)) expect(segment.id).toBe('s_1');
    for await (const member of client.paginate((query) => client.listContactListMembers('cl_1', query))) {
      expect(member.id).toBe('m_1');
      break;
    }
    expect(call(0).url).toBe(`${BASE}/segments`);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('server errors on submits', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const SUBMITS: Array<[name: string, run: (c: PoliticalCommsClient) => Promise<unknown>]> = [
    ['submitBrand', (c) => c.submitBrand('x_1')],
    ['vetBrand', (c) => c.vetBrand('x_1', { type: 'external' })],
    ['submitCampaign', (c) => c.submitCampaign('x_1')],
    ['submitTollFreeVerification', (c) => c.submitTollFreeVerification('x_1')],
    ['submitCampaignVerifyRequest', (c) => c.submitCampaignVerifyRequest('x_1')],
    ['verifyCampaignVerifyRequestPin', (c) => c.verifyCampaignVerifyRequestPin('x_1', { pin: '1' })],
    ['resendCampaignVerifyRequestPin', (c) => c.resendCampaignVerifyRequestPin('x_1')],
    ['addFunds', (c) => c.addFunds({ amount: 25 }, { idempotencyKey: 'funds-2026-0001' })],
    ['createPhoneNumber', (c) => c.createPhoneNumber({ numbers: ['+12025550143'] })],
    [
      'createDomain purchase',
      (c) =>
        c.createDomain(
          { domain: 'example.org', purchase: true, uses: { link: 'go' }, expected_total: 20 },
          { idempotencyKey: 'domain-2026-0001' },
        ),
    ],
  ];

  it.each(SUBMITS)('%s surfaces a 502 at once', async (_name, run) => {
    const { client, fetchMock } = setup(() => reply(502, { success: false, error: 'no answer', code: 'UNCONFIRMED' }));
    await expect(run(client)).rejects.toMatchObject({ code: 'UNCONFIRMED', statusCode: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(SUBMITS.slice(-3))('%s retries a 429 with the same key', async (_name, run) => {
    const { client, call } = setup(() => reply(429, { code: 'RATE_LIMIT_EXCEEDED' }));
    const pending = run(client);
    await vi.runAllTimersAsync();
    await pending;
    expect(call(1).headers['Idempotency-Key']).toBe(call(0).headers['Idempotency-Key']);
  });

  it('still retries a 429 on a submit, with the same key', async () => {
    const { client, call } = setup(() => reply(429, { code: 'RATE_LIMIT_EXCEEDED' }));
    const pending = client.submitBrand('x_1');
    await vi.runAllTimersAsync();
    await pending;
    expect(call(1).headers['Idempotency-Key']).toBe(call(0).headers['Idempotency-Key']);
  });
});
