import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const DIST_ENTRY = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'index.js');
const id = 'x_1';

type Row = [tool: string, mode: string, args: Record<string, unknown>, request: string, body?: unknown];

/** Fields that go in the request body unchanged. */
const committee = { name: 'Friends of Ada', general_campaign_email: 'a@example.org', committee_type: 'H', campaign_locale: 'federal' };
const contact = { name: 'Field team', contact_first_name: 'Ada', contact_last_name: 'Poe', contact_email: 'ada@example.org' };
const textRules = { operations: [{ type: 'project_clicks', mode: 'add', project_id: 'p_1' }] };
const emailRules = { combinator: 'and', rules: [{ type: 'source_list', operator: 'in', list_ids: ['cl_1'] }] };
const script = { message_text: 'Vote Tuesday' };
const email = { subject: 'Hi', html: '<p>Hi</p>' };
const sequence = { stop_on_reply: true, steps: [{ template_id: 't_1', delay_days: 2, send_time: '09:00' }] };
const dates = { start_date: '2026-12-01', end_date: '2026-12-02' };

const READS: Row[] = [
  ['read_organizations', 'list', { cursor: 'start', limit: 5 }, 'GET /organizations?cursor=start&limit=5'],
  ['read_organizations', 'detail', { id }, 'GET /organizations/x_1'],
  ['read_billing', 'usage_by_organization', dates, 'GET /ledger/usage/by-initiator?startDate=2026-12-01&endDate=2026-12-02'],
  ['read_billing', 'prices', { organization_id: 'o_1' }, 'GET /prices?organization_id=o_1&limit=50'],
  ['read_webhook_endpoints', 'list', { organization_id: 'o_1', limit: 5 }, 'GET /webhook-endpoints?organization_id=o_1&limit=5'],
  ['read_exports', 'list', { type: 'ledger', cursor: 'c' }, 'GET /exports?type=ledger&limit=50&cursor=c'],
  ['read_exports', 'detail', { id }, 'GET /exports/x_1'],
  ['read_brands', 'list', { organization_id: 'o_1' }, 'GET /brands?organization_id=o_1&limit=50&cursor=start'],
  ['read_brands', 'detail', { id }, 'GET /brands/x_1'],
  ['read_campaigns', 'list', { brand_id: 'b_1', cursor: 'c' }, 'GET /campaigns?brand_id=b_1&cursor=c&limit=50'],
  ['read_campaigns', 'detail', { id }, 'GET /campaigns/x_1'],
  ['read_campaign_verify_requests', 'list', { status: 'VERIFIED' }, 'GET /campaign-verify-requests?status=VERIFIED&limit=50'],
  ['read_campaign_verify_requests', 'detail', { id }, 'GET /campaign-verify-requests/x_1'],
  ['read_toll_free_verifications', 'list', { status: 'In Progress' }, 'GET /toll-free-verifications?status=In+Progress&limit=50&cursor=start'],
  ['read_toll_free_verifications', 'detail', { id }, 'GET /toll-free-verifications/x_1'],
  ['read_phone_numbers', '', { channel: 'toll-free', owner_type: 'unassigned' }, 'GET /phone-numbers?channel=toll-free&owner_type=unassigned&limit=50&cursor=start'],
  ['read_tracking_domains', '', { organization_id: 'o_1' }, 'GET /tracking-domains?organization_id=o_1&limit=50&cursor=start'],
  ['read_contact_lists', 'list', { channel: 'all', limit: 5 }, 'GET /contact-lists?channel=all&limit=5&cursor=start'],
  ['read_contact_lists', 'members', { id, channel: 'email', limit: 5 }, 'GET /contact-lists/x_1/members?channel=email&limit=5'],
  ['read_tags', '', { cursor: 'c' }, 'GET /tags?cursor=c&limit=50'],
  ['read_people', 'list', { phone: '+12025550123' }, 'GET /people?phone=%2B12025550123&limit=50'],
  ['read_people', 'timeline', { id, limit: 5 }, 'GET /people/x_1/timeline?limit=5'],
  ['read_segments', 'list', { channel: 'text' }, 'GET /segments?channel=text&limit=50'],
  ['read_segments', 'detail', { id }, 'GET /segments/x_1'],
  ['read_segments', 'preview', { channel: 'text', brand_id: 'b_1', rules: textRules }, 'POST /segments/preview', 'args'],
  ['read_projects', 'list', { type: 'survey', limit: 5 }, 'GET /projects?type=survey&limit=5&cursor=start'],
  ['read_projects', 'list', { type: 'survey' }, 'GET /projects?type=survey&limit=50&cursor=start'],
  ['read_projects', 'report', { id, sections: 'links,timeline' }, 'GET /projects/x_1/report?sections=links%2Ctimeline'],
  ['read_projects', 'estimate', { protocol: 'sms', message_text: 'Hi', contact_list_ids: ['cl_1'] }, 'POST /projects/estimate', 'args'],
  ['read_projects', 'all_stats', { ...dates, status: 'completed', limit: 5, offset: 10 }, 'GET /projects/stats?startDate=2026-12-01&endDate=2026-12-02&status=completed&limit=5&offset=10'],
  ['read_media', 'list', { brand_id: 'b_1' }, 'GET /media?brand_id=b_1&limit=50&cursor=start'],
  ['read_media', 'detail', { id }, 'GET /media/x_1'],
  ['read_text_templates', 'list', { type: 'survey', search: 'gotv' }, 'GET /text-templates?type=survey&search=gotv&limit=50'],
  ['read_text_templates', 'detail', { id }, 'GET /text-templates/x_1'],
  ['read_conversations', 'list', { project_id: 'p_1', include_test: true, reply_reaction: 'yes', reply_issue: 'housing', reply_leaning: 'support' },
    'GET /conversations?project_id=p_1&include_test=true&reply_reaction=yes&reply_issue=housing&reply_leaning=support&limit=50'],
  ['read_conversations', 'list', { organization_id: 'o_1' }, 'GET /conversations?organization_id=o_1&limit=50'],
  ['read_conversations', 'check_reply', { id, text: 'Hi' }, 'POST /conversations/x_1/messages', { text: 'Hi', check_only: true }],
  ['read_campaigns', 'list', { ended: true }, 'GET /campaigns?ended=true&limit=50&cursor=start'],
  ['read_webhook_endpoints', 'detail', { id, deliveries: 'failed' }, 'GET /webhook-endpoints/x_1?deliveries=failed'],
  ['read_email_suppressions', '', { organization_id: 'o_1' }, 'GET /email/suppressions?organization_id=o_1&limit=50'],
  ['read_drafts', 'list', { status: 'pending' }, 'GET /drafts?status=pending&limit=50'],
  ['read_drafts', 'detail', { id }, 'GET /drafts/x_1'],
  ['read_email_campaigns', 'list', { organization_id: 'o_1', status: 'ready' }, 'GET /email/campaigns?organization_id=o_1&limit=50&status=ready'],
  ['read_email_campaigns', 'report', { id, sections: 'links' }, 'GET /email/campaigns/x_1/report?sections=links'],
  ['read_email_campaigns', 'recipients', { id, status: 'not_sent' }, 'GET /email/campaigns/x_1/recipients?limit=50&status=not_sent'],
  ['read_email_templates', 'list', { organization_id: 'o_1', search: 'a' }, 'GET /email/templates?organization_id=o_1&limit=50&search=a'],
  ['read_email_domains', 'list', { organization_id: 'o_1' }, 'GET /email/domains?organization_id=o_1&limit=50'],
  ['read_email_senders', 'list', { organization_id: 'o_1' }, 'GET /email/senders?organization_id=o_1'],
  ['read_email_senders', 'detail', { id }, 'GET /email/senders/x_1'],
  ['read_email_suppressions', '', { scope: 'domain' }, 'GET /email/suppressions?limit=50&scope=domain'],
  ['read_email_suppressions', '', { scope: 'identity' }, 'GET /email/suppressions?limit=50&scope=identity'],
  ['read_phone_numbers', 'detail', { id }, 'GET /phone-numbers/x_1'],
  ['read_phone_numbers', 'available', { type: 'toll_free', area_code: '833', limit: 5 }, 'GET /phone-numbers/available?type=toll_free&area_code=833&limit=5'],
  ['read_billing', 'balance', { organization_id: 'o_1' }, 'GET /balance?organization_id=o_1'],
  ['read_billing', 'ledger', { type: 'payment', from: '2026-12-01', limit: 5 }, 'GET /ledger?type=payment&from=2026-12-01&limit=5'],
  ['read_billing', 'invoices', { organization_id: 'o_1' }, 'GET /invoices?organization_id=o_1&limit=50'],
  ['read_domains', 'list', { purpose: 'registration' }, 'GET /domains?purpose=registration&limit=50'],
  ['read_domains', 'detail', { id }, 'GET /domains/x_1'],
  ['read_opt_outs', 'list', { phone: '+12025550123', brand_id: 'b_1' }, 'GET /opt-outs?phone=%2B12025550123&brand_id=b_1&limit=50'],
  ['read_opt_outs', 'groups', { organization_id: 'o_1' }, 'GET /opt-out-groups?organization_id=o_1&limit=50'],
];

/** 'args' as the body: the request carries exactly the tool's own fields, less the id. */
const WRITES: Row[] = [
  ['write_organizations', 'create', { ...contact, organization_id: 'o_1', phone: '+12025550123', website: null }, 'POST /organizations', 'args'],
  ['write_organizations', 'update', { id, branding: { logo_media_id: null, corner_style: 'pill' } }, 'PATCH /organizations/x_1', 'args'],
  ['write_webhook_endpoints', 'create', { name: 'CRM', url: 'https://example.org/hook', event_types: ['brand.status_changed'] }, 'POST /webhook-endpoints', 'args'],
  ['write_webhook_endpoints', 'update', { id, enabled: false }, 'PATCH /webhook-endpoints/x_1', 'args'],
  ['write_webhook_endpoints', 'update', { id, event_types: ['export.status_changed'] }, 'PATCH /webhook-endpoints/x_1', 'args'],
  ['write_phone_numbers', 'update', { id, optout_reply_prefix: 'Bye.', optout_reply_suffix: null, optout_keywords: ['ENOUGH'], optin_reply_prefix: null, optin_reply_suffix: 'Back.', optin_keywords: [] }, 'PATCH /phone-numbers/x_1', 'args'],
  ['write_webhook_endpoints', 'rotate_secret', { id }, 'POST /webhook-endpoints/x_1/rotate-secret'],
  ['write_webhook_endpoints', 'test', { id }, 'POST /webhook-endpoints/x_1/test'],
  ['write_exports', 'create', { type: 'project_results', project_id: 'p_1', file: 'responses' }, 'POST /exports', 'args'],
  ['write_brands', 'create', { company_name: 'Friends of Ada', vertical: 'POLITICAL', campaign_verify_request_id: 'cv_1', test_numbers: [{ phone: '+12025550123' }] }, 'POST /brands', 'args'],
  ['write_brands', 'update', { id, email: 'a@example.org' }, 'PATCH /brands/x_1', 'args'],
  ['write_brands', 'submit', { id }, 'POST /brands/x_1/submit'],
  ['write_brands', 'vet', { id, type: 'existing', campaign_verify_token: 'tok' }, 'POST /brands/x_1/vet', 'args'],
  ['write_campaigns', 'create', { brand_id: 'b_1', name: 'GOTV', use_case: 'POLITICAL', sample_messages: ['Hi'], embedded_link: true }, 'POST /campaigns', 'args'],
  ['write_campaigns', 'update', { id, notes: null, optout_reply_prefix: 'Bye.', optout_keywords: ['ENOUGH'] }, 'PATCH /campaigns/x_1', 'args'],
  ['write_campaigns', 'submit', { id }, 'POST /campaigns/x_1/submit'],
  ['write_campaigns', 'submit', { id, appeal_reason: 'Added the brand name' }, 'POST /campaigns/x_1/submit', 'args'],
  ['write_campaign_verify_requests', 'create', { ...committee, fec_committee_id: 'C001' }, 'POST /campaign-verify-requests', 'args'],
  ['write_campaign_verify_requests', 'create', { token: 'tok', brand_id: 'b_1' }, 'POST /campaign-verify-requests', 'args'],
  ['write_campaign_verify_requests', 'update', { id, locality: null, verification_method: 'text' }, 'PATCH /campaign-verify-requests/x_1', 'args'],
  ['write_campaign_verify_requests', 'submit', { id }, 'POST /campaign-verify-requests/x_1/submit'],
  ['write_campaign_verify_requests', 'verify_pin', { id, pin: '012345' }, 'POST /campaign-verify-requests/x_1/verify-pin', 'args'],
  ['write_campaign_verify_requests', 'resend_pin', { id }, 'POST /campaign-verify-requests/x_1/resend-pin'],
  ['write_campaign_verify_requests', 'renew', { id }, 'POST /campaign-verify-requests/x_1/renew'],
  ['write_toll_free_verifications', 'create', { name: 'GOTV', org_type: 'political', message_volume: '10,000', phone_number_ids: ['pn_1'] }, 'POST /toll-free-verifications', 'args'],
  ['write_toll_free_verifications', 'update', { id, business_addr2: null, business_city: 'Austin' }, 'PATCH /toll-free-verifications/x_1', 'args'],
  ['write_toll_free_verifications', 'submit', { id }, 'POST /toll-free-verifications/x_1/submit'],
  ['write_contact_lists', 'import', { upload_id: 'up_1', list_name: 'A', field_mapping: [{ column: 'Cell', field: 'phone' }] }, 'POST /contact-lists/import', 'args'],
  ['write_contact_lists', 'create_upload', { filename: 'a.csv', size_bytes: 12 }, 'POST /uploads',
    { purpose: 'contact_file', content_type: 'text/csv', filename: 'a.csv', size_bytes: 12 }],
  ['write_contact_lists', 'analyze', { id }, 'POST /contact-lists/x_1/analyze'],
  ['write_segments', 'create', { channel: 'email', name: 'Donors', rules: emailRules, auto_refresh: true }, 'POST /segments', 'args'],
  ['write_segments', 'update', { id, name: 'Donors' }, 'PATCH /segments/x_1', 'args'],
  ['write_projects', 'update', { id, message_text: 'Hi', goal: null, follow_ups: null }, 'PATCH /projects/x_1', 'args'],
  ['write_projects', 'approve', { id }, 'POST /projects/x_1/approve'],
  ['write_projects', 'reject', { id }, 'POST /projects/x_1/reject'],
  ['write_projects', 'reject', { id, reason: 'Wrong date' }, 'POST /projects/x_1/reject', 'args'],
  ['write_media', 'import', { source_url: 'https://example.org/a.png', usage: 'mms' }, 'POST /media', 'args'],
  ['write_text_templates', 'create', { type: 'broadcast', name: 'GOTV', content: script }, 'POST /text-templates', 'args'],
  ['write_text_templates', 'update', { id, description: null, content: script }, 'PATCH /text-templates/x_1', 'args'],
  ['write_conversations', 'update', { id, add_tags: ['Volunteer'], read: true }, 'PATCH /conversations/x_1', 'args'],
  ['write_conversations', 'update', { id, status: 'inactive' }, 'PATCH /conversations/x_1', 'args'],
  ['write_drafts', 'submit', { conversation_id: 'c_1', text: 'Hi' }, 'POST /drafts', 'args'],
  ['write_drafts', 'approve', { id, updated_at: '2026-12-26T15:04:09.000Z' }, 'POST /drafts/x_1/approve', 'args'],
  ['write_drafts', 'reject', { id }, 'POST /drafts/x_1/reject'],
  ['write_generations', 'broadcast', { goal: 'Vote', protocol: 'sms' }, 'POST /generations', { kind: 'broadcast', goal: 'Vote', protocol: 'sms' }],
  ['write_generations', 'report_summary', { project_id: 'p_1' }, 'POST /generations', { kind: 'report_summary', project_id: 'p_1' }],
  ['write_email_campaigns', 'create', { name: 'GOTV', sender_identity_id: 's_1', template_id: 't_1', segment_id: 'sg_1', sequence }, 'POST /email/campaigns', 'args'],
  ['write_email_campaigns', 'update', { id, segment_id: null, sequence: null, subject: 'Hi' }, 'PATCH /email/campaigns/x_1', 'args'],
  ['write_email_campaigns', 'copy', { id }, 'POST /email/campaigns/x_1/copy'],
  ['write_email_campaigns', 'test', { id, to: ['a@example.org'] }, 'POST /email/campaigns/x_1/test', 'args'],
  ['write_email_campaigns', 'approve', { id }, 'POST /email/campaigns/x_1/approve'],
  ['write_email_templates', 'create', { name: 'Hi', content: email }, 'POST /email/templates', 'args'],
  ['write_email_templates', 'update', { id, description: null }, 'PATCH /email/templates/x_1', 'args'],
  ['write_email_templates', 'test', { id, to: ['a@example.org'], sender_identity_id: 's_1' }, 'POST /email/templates/x_1/test', 'args'],
  ['write_email_domains', 'create', { domain: 'example.org' }, 'POST /email/domains', 'args'],
  ['write_email_domains', 'verify', { id }, 'POST /email/domains/x_1/verify'],
  ['write_email_senders', 'create', { email_domain_id: 'd_1', from_local_part: 'ada', from_name: 'Ada', reply_to: 'a@example.org', authorized_by_candidate: null }, 'POST /email/senders', 'args'],
  ['write_email_senders', 'update', { id, disclaimer: null }, 'PATCH /email/senders/x_1', 'args'],
  ['write_email_senders', 'set_status', { id, status: 'active' }, 'PATCH /email/senders/x_1', 'args'],
  ['write_email_suppressions', 'add', { scope: 'org', emails: ['a@example.org'], reason: 'manual' }, 'POST /email/suppressions', 'args'],
  ['write_phone_numbers', 'buy', { numbers: ['+12025550123'], campaign_id: 'c_1' }, 'POST /phone-numbers', 'args'],
  ['write_phone_numbers', 'update', { id, description: null, shares: [] }, 'PATCH /phone-numbers/x_1', 'args'],
  ['write_billing', 'auto_recharge', { auto_recharge: { enabled: false } }, 'PATCH /balance', 'args'],
  ['write_domains', 'add', { domain: 'go.example.org', purpose: 'link' }, 'POST /domains', 'args'],
  ['write_domains', 'verify', { id }, 'POST /domains/x_1/verify'],
  ['write_opt_outs', 'add', { phone: '+12025550123', brand_id: 'b_1' }, 'POST /opt-outs', 'args'],
  ['write_opt_outs', 'create_group', { name: 'PAC' }, 'POST /opt-out-groups', 'args'],
  ['write_opt_outs', 'update_group', { id, members: [{ kind: 'brand', id: 'b_1' }] }, 'PATCH /opt-out-groups/x_1', 'args'],
];

describe('political-comms MCP server operations', () => {
  let client: Client;
  let api: Server;
  const requests: Array<{ line: string; body: unknown; key?: string }> = [];
  let replies: Record<string, unknown> = {};
  let failure: { status: number; body: unknown } | undefined;

  beforeAll(async () => {
    api = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const path = req.url!.replace('/v1', '');
      const key = req.headers['idempotency-key'] as string | undefined;
      requests.push({ line: `${req.method} ${path}`, body: raw ? JSON.parse(raw) : undefined, key });
      res.writeHead(failure?.status ?? 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(failure?.body ?? { success: true, data: replies[path] ?? {} }));
    });
    await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
    client = new Client({ name: 'test-client', version: '0.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [DIST_ENTRY],
        env: {
          ...process.env,
          POLITICAL_COMMS_API_KEY: 'pc_live_test',
          POLITICAL_COMMS_BASE_URL: `http://127.0.0.1:${(api.address() as AddressInfo).port}/v1`,
        } as Record<string, string>,
      }),
    );
  }, 20_000);

  afterAll(async () => {
    await client.close();
    await new Promise((resolve) => api.close(resolve));
  });

  beforeEach(() => {
    requests.length = 0;
    replies = {};
    failure = undefined;
  });

  async function call(name: string, args: Record<string, unknown>) {
    const result = await client.callTool({ name, arguments: args });
    return { isError: !!result.isError, text: (result.content as Array<{ text: string }>)[0]!.text };
  }

  function expected([, , args, line, body]: Row) {
    const { id: _id, ...fields } = args;
    return [{ line, body: body === 'args' ? fields : body }];
  }

  it.each(READS)('%s %s sends its request without confirm', async (...row) => {
    const [tool, view, args] = row;
    const result = await call(tool, { ...args, ...(view && { view }) });
    expect(result.isError, result.text).toBe(false);
    expect(requests).toMatchObject(expected(row));
  });

  it.each(WRITES)('%s %s sends its request only with confirm: true', async (...row) => {
    const [tool, action, args] = row;
    const refused = await call(tool, { ...args, action });
    expect(refused.isError).toBe(true);
    expect(refused.text).toContain(`Not run: ${tool} action ${action} needs confirm: true.`);
    // Looking a price up is the only thing an unconfirmed call may do.
    expect(requests.filter((request) => !request.line.startsWith('GET '))).toEqual([]);

    requests.length = 0;
    const result = await call(tool, { ...args, action, confirm: true });
    expect(result.isError, result.text).toBe(false);
    expect(requests).toMatchObject(expected(row));
  });

  const key = 'key-0123456789abcdef';
  const uses = { link: 'go' };
  const charged: Array<[string, string, Record<string, unknown>, string, Record<string, unknown>]> = [
    ['write_billing', 'add_funds', { amount: 25 }, 'POST /balance/add-funds', { amount: 25 }],
    ['write_domains', 'buy', { domain: 'example.org', uses, expected_total: '14.00' }, 'POST /domains',
      { domain: 'example.org', uses, expected_total: '14.00', purchase: true }],
    ['write_generations', 'email_template', { brief: 'Ask for early votes' }, 'POST /generations',
      { kind: 'email_template', brief: 'Ask for early votes' }],
  ];

  it.each(charged)("%s %s needs the caller's idempotency_key and sends that one", async (tool, action, args, line, body) => {
    const missing = await call(tool, { ...args, action, confirm: true });
    expect(missing.isError).toBe(true);
    expect(missing.text).toContain('needs idempotency_key');

    const unconfirmed = await call(tool, { ...args, action, idempotency_key: key });
    expect(unconfirmed.text).toContain('needs confirm: true');
    expect(requests).toEqual([]);

    failure = { status: 409, body: { success: false, error: 'Still processing', code: 'IDEMPOTENCY_CONFLICT' } };
    const unsettled = await call(tool, { ...args, action, confirm: true, idempotency_key: key });
    expect(unsettled.text).toContain('SAME idempotency_key');
    expect(requests).toEqual([{ line, body, key }]);
  });

  it('checks a domain price from the read tool, with no expected total', async () => {
    const result = await call('read_domains', { view: 'price', domain: 'example.org', uses });
    expect(result.isError, result.text).toBe(false);
    expect(requests).toMatchObject([{ line: 'POST /domains', body: { domain: 'example.org', uses, purchase: true } }]);
    expect(requests[0]!.body).not.toHaveProperty('expected_total');
  });

  const price = (key: string, unit_price: number, product_code = key) => ({ key, unit_price, product_code });
  const prices = {
    data: [
      price('brand_10dlc', 4.5),
      price('campaign_10dlc', 10),
      price('campaign_verify', 95, 'campaign_verify_vetting'),
      price('number_lookup', 0.0005),
      price('standard', 40, 'standard_vetting'),
    ],
    has_more: false,
    next_cursor: null,
  };

  it.each<[string, string, Record<string, unknown>, string, Record<string, unknown>, string]>([
    ['write_brands', 'submit', {}, '/brands/x_1', {}, 'The fee is $4.50'],
    ['write_brands', 'vet', { type: 'external' }, '/brands/x_1', {}, 'The fee is $40.00'],
    ['write_campaigns', 'submit', {}, '/campaigns/x_1', { use_case: 'MIXED' }, '$30.00 (3 months at $10.00)'],
    ['write_campaigns', 'submit', {}, '/campaigns/x_1', { use_case: 'POLITICAL' }, '$10.00 (1 month at $10.00)'],
    ['write_campaign_verify_requests', 'submit', {}, '/campaign-verify-requests/x_1', {}, 'The fee is $95.00'],
    ['write_contact_lists', 'analyze', {}, '/contact-lists/x_1', { stats: { total: 12000 } }, 'At most $6.00: 12,000 numbers at $0.0005 each'],
  ])('%s %s quotes the price of the organization that pays', async (tool, action, args, path, record, quote) => {
    replies = { [path]: { ...record, organization_id: 'o_2' }, '/prices?organization_id=o_2': prices };
    const { isError, text } = await call(tool, { id, action, ...args });
    expect(isError).toBe(true);
    expect(text).toContain(quote);
    expect(requests.map((request) => request.line)).toEqual([`GET ${path}`, 'GET /prices?organization_id=o_2']);
  });

  it('quotes no price when the record names no organization, and none for a free vetting or appeal', async () => {
    const unknown = await call('write_brands', { action: 'submit', id });
    expect(unknown.text).toContain('do not guess an amount');
    expect(requests.map((request) => request.line)).toEqual(['GET /brands/x_1']);
    requests.length = 0;
    expect((await call('write_brands', { action: 'vet', id, type: 'existing' })).text).toContain('this call is free');
    expect((await call('write_campaigns', { action: 'submit', id, appeal_reason: 'Fixed' })).text).toContain('this call is free');
    expect(requests).toEqual([]);
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['write_campaign_verify_requests', { action: 'create', token: 't', brand_id: 'b', name: 'N' }, 'takes token and brand_id, and nothing else'],
    ['write_campaign_verify_requests', { action: 'create', name: 'N' }, 'Missing: general_campaign_email, committee_type, campaign_locale'],
    ['write_contact_lists', { action: 'import', list_name: 'A' }, 'exactly one of source_url or upload_id'],
    ['write_contact_lists', { action: 'import', list_name: 'A', source_url: 'https://a.test/a.csv', upload_id: 'u' }, 'exactly one of source_url or upload_id'],
    ['write_segments', { action: 'create', channel: 'text', name: 'N', rules: textRules, auto_refresh: true }, 'channel text does not take auto_refresh'],
    ['read_people', {}, 'exactly one of phone or email'],
    ['read_people', { phone: '+12025550123', email: 'a@example.org' }, 'exactly one of phone or email'],
    ['write_brands', { action: 'update', id, company_name: null }, 'must be string'],
    ['write_conversations', { action: 'update', id, remove_tags: ['x'] }, 'does not take remove_tags'],
  ])('%s refuses %j before calling the API', async (tool, args, message) => {
    const result = await call(tool, { ...args, ...(tool.startsWith('write_') && { confirm: true }) });
    expect(result.isError).toBe(true);
    expect(result.text).toContain(message);
    expect(requests).toEqual([]);
  });

  it('passes on the fields an API error names', async () => {
    failure = {
      status: 422,
      body: { success: false, error: 'The brand is incomplete', code: 'BRAND_INCOMPLETE', details: { missing: ['ein'] } },
    };
    const { isError, text } = await call('write_brands', { action: 'submit', id, confirm: true });
    expect(isError).toBe(true);
    expect(text).toContain('BRAND_INCOMPLETE');
    expect(text).toContain('Details: {"missing":["ein"]}');
  });

  it('advertises every type and value a shared field takes in any mode', async () => {
    const { tools } = await client.listTools();
    const fields = (name: string) =>
      tools.find((tool) => tool.name === name)!.inputSchema.properties as Record<string, { type?: unknown; enum?: unknown[] }>;
    expect(fields('write_campaign_verify_requests').locality).toMatchObject({
      type: ['string', 'null'],
      enum: ['state', 'local', 'tribal', null],
    });
    for (const tool of tools) {
      for (const [field, schema] of Object.entries(fields(tool.name))) {
        expect(schema.type, `${tool.name} ${field}`).toBeDefined();
      }
    }
  });
});
