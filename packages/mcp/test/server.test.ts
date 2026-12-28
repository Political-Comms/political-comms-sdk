import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { createDocsClient, parseLlmsFull } from '../src/docs.js';

const DIST_ENTRY = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'index.js');

const README = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'README.md'), 'utf8');
const CHANGELOG = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'CHANGELOG.md'), 'utf8');

const READ_TOOLS = [
  'read_organizations',
  'read_campaigns',
  'read_contact_lists',
  'read_tags',
  'read_projects',
  'read_message_stats',
  'read_conversations',
  'read_email_campaigns',
  'read_email_templates',
  'read_email_domains',
  'read_email_senders',
  'read_email_suppressions',
  'read_billing',
  'read_webhook_endpoints',
  'read_drafts',
  'read_brands',
  'read_campaign_verify_requests',
  'read_toll_free_verifications',
  'read_phone_numbers',
  'read_tracking_domains',
  'read_people',
  'read_segments',
  'read_media',
  'read_text_templates',
  'read_exports',
  'read_domains',
  'read_opt_outs',
  // Public docs; no API key needed.
  'search_docs',
  'get_doc',
];

// Signing up happens before there is a key, so these stand outside the resource tools.
const SIGNUP_TOOLS = ['signup_start', 'signup_status'];

const WRITE_TOOLS = [
  'write_contact_lists',
  'write_tags',
  'write_projects',
  'write_media',
  'write_conversations',
  'write_email_campaigns',
  'write_drafts',
  'write_generations',
  'write_organizations',
  'write_brands',
  'write_campaigns',
  'write_campaign_verify_requests',
  'write_toll_free_verifications',
  'write_segments',
  'write_text_templates',
  'write_email_templates',
  'write_email_domains',
  'write_email_senders',
  'write_email_suppressions',
  'write_webhook_endpoints',
  'write_exports',
  'write_phone_numbers',
  'write_billing',
  'write_domains',
  'write_opt_outs',
];

const dates = { start_date: '2026-12-01', end_date: '2026-12-02' };
const range = 'startDate=2026-12-01&endDate=2026-12-02';
const id = 'x_1';

/**
 * Every tool of 0.29.0 except the two docs tools: its replacement, the mode the README names, arguments
 * for it, and the request the old tool made. The README and CHANGELOG tables are checked against this.
 */
const MIGRATION: Array<[old: string, tool: string, mode: string, args: Record<string, unknown>, request: string]> = [
  ['list_organizations', 'read_organizations', 'view: list', {}, 'GET /organizations'],
  ['get_hierarchy', 'read_organizations', 'view: hierarchy', {}, 'GET /hierarchy'],
  ['list_projects', 'read_projects', 'view: list', {}, 'GET /projects'],
  ['get_project', 'read_projects', 'view: detail', { id }, 'GET /projects/x_1'],
  ['get_project_throughput', 'read_projects', 'view: throughput', { id }, 'GET /projects/x_1/throughput'],
  ['list_project_recipients', 'read_projects', 'view: recipients', { id }, 'GET /projects/x_1/recipients'],
  ['get_project_send_check', 'read_projects', 'view: send_check', { id }, 'GET /projects/x_1/send-check'],
  ['get_campaign_throughput', 'read_campaigns', 'view: throughput', { id }, 'GET /campaigns/x_1/throughput'],
  ['get_project_stats', 'read_projects', 'view: stats', { id }, 'GET /projects/x_1/stats'],
  ['get_project_survey_results', 'read_projects', 'view: survey_results', { id }, 'GET /projects/x_1/survey-results'],
  ['list_contact_lists', 'read_contact_lists', 'view: list', {}, 'GET /contact-lists'],
  ['get_contact_list', 'read_contact_lists', 'view: detail', { id }, 'GET /contact-lists/x_1'],
  ['download_contact_list', 'read_contact_lists', 'view: download', { id, type: 'original' }, 'GET /contact-lists/x_1/download?type=original'],
  ['get_message_stats', 'read_message_stats', '', dates, `GET /messages/stats?${range}`],
  ['get_ledger_usage', 'read_billing', 'view: usage', dates, `GET /ledger/usage?${range}`],
  ['create_project', 'write_projects', 'action: create', { organization_id: 'o', name: 'n', phone_number_ids: ['p'], protocol: 'sms', message_text: 'Hi' }, 'POST /projects'],
  ['test_project', 'write_projects', 'action: test', { id, phones: ['+12025550141'] }, 'POST /projects/x_1/test'],
  ['schedule_project', 'write_projects', 'action: schedule', { id, scheduled_at: '2026-12-30T10:00:00-05:00', scheduled_timezone: 'America/New_York' }, 'POST /projects/x_1/schedule'],
  ['unschedule_project', 'write_projects', 'action: unschedule', { id }, 'POST /projects/x_1/unschedule'],
  ['pause_project', 'write_projects', 'action: pause', { id }, 'POST /projects/x_1/pause'],
  ['start_project', 'write_projects', 'action: start', { id }, 'POST /projects/x_1/start'],
  ['end_project', 'write_projects', 'action: end', { id }, 'POST /projects/x_1/end'],
  ['add_project_recipient', 'write_projects', 'action: add_recipient', { id, phone_number: '+12025550141' }, 'POST /projects/x_1/recipients'],
  ['create_project_hook', 'write_projects', 'action: create_hook', { id }, 'POST /projects/x_1/hook'],
  ['copy_project', 'write_projects', 'action: copy', { id }, 'POST /projects/x_1/copy'],
  ['list_conversations', 'read_conversations', 'view: list', {}, 'GET /conversations'],
  ['get_conversation', 'read_conversations', 'view: detail', { id }, 'GET /conversations/x_1'],
  ['list_conversation_messages', 'read_conversations', 'view: messages', { id }, 'GET /conversations/x_1/messages'],
  ['reply_to_conversation', 'write_conversations', 'action: reply', { id, text: 'Hi' }, 'POST /conversations/x_1/messages'],
  ['list_webhook_endpoints', 'read_webhook_endpoints', 'view: list', {}, 'GET /webhook-endpoints'],
  ['get_webhook_endpoint', 'read_webhook_endpoints', 'view: detail', { id }, 'GET /webhook-endpoints/x_1'],
  ['list_email_domains', 'read_email_domains', 'view: list', {}, 'GET /email/domains'],
  ['get_email_domain', 'read_email_domains', 'view: detail', { id }, 'GET /email/domains/x_1'],
  ['list_email_senders', 'read_email_senders', '', {}, 'GET /email/senders'],
  ['list_email_suppressions', 'read_email_suppressions', '', {}, 'GET /email/suppressions'],
  ['list_email_campaigns', 'read_email_campaigns', 'view: list', {}, 'GET /email/campaigns'],
  ['get_email_campaign', 'read_email_campaigns', 'view: detail', { id }, 'GET /email/campaigns/x_1'],
  ['get_email_campaign_stats', 'read_email_campaigns', 'view: stats', { id }, 'GET /email/campaigns/x_1/stats'],
  ['schedule_email_campaign', 'write_email_campaigns', 'action: schedule', { id }, 'POST /email/campaigns/x_1/schedule'],
  ['unschedule_email_campaign', 'write_email_campaigns', 'action: unschedule', { id }, 'POST /email/campaigns/x_1/unschedule'],
  ['pause_email_campaign', 'write_email_campaigns', 'action: pause', { id }, 'POST /email/campaigns/x_1/pause'],
  ['resume_email_campaign', 'write_email_campaigns', 'action: resume', { id }, 'POST /email/campaigns/x_1/resume'],
  ['end_email_campaign', 'write_email_campaigns', 'action: end', { id }, 'POST /email/campaigns/x_1/end'],
  ['add_email_campaign_recipient', 'write_email_campaigns', 'action: add_recipient', { id, email: 'ada@example.org' }, 'POST /email/campaigns/x_1/recipients'],
  ['create_email_campaign_hook', 'write_email_campaigns', 'action: create_hook', { id }, 'POST /email/campaigns/x_1/hook'],
  ['list_email_templates', 'read_email_templates', 'view: list', {}, 'GET /email/templates'],
  ['get_email_template', 'read_email_templates', 'view: detail', { id }, 'GET /email/templates/x_1'],
  ['list_tags', 'read_tags', '', {}, 'GET /tags'],
  ['create_contact_card', 'write_media', 'action: create_contact_card', { first_name: 'Dana', phones: [{ number: '+15551234567', type: 'work' }] }, 'POST /media/contact-cards'],
  ['create_calendar_invite', 'write_media', 'action: create_calendar_invite', { title: 'T', starts_at: '2027-01-09T18:00:00Z', ends_at: '2027-01-09T19:00:00Z' }, 'POST /media/calendar-invites'],
  ['create_tag', 'write_tags', 'action: create', { name: 'Volunteers' }, 'POST /tags'],
  ['rename_tag', 'write_tags', 'action: update', { id, name: 'Core' }, 'PATCH /tags/x_1'],
  ['add_tag_contacts', 'write_tags', 'action: add_contacts', { id, identifiers: ['+12025550141'] }, 'POST /tags/x_1/contacts'],
  ['import_contact_list', 'write_contact_lists', 'action: import', { source_url: 'https://example.org/a.csv', list_name: 'A' }, 'POST /contact-lists/import'],
];

type JsonSchema = {
  type?: string;
  description?: string;
  enum?: string[];
  required?: string[];
  properties: Record<string, JsonSchema>;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  additionalProperties?: unknown;
};

const schemaOf = (tool: Tool) => tool.inputSchema as unknown as JsonSchema;

/** Everything an assistant reads about a tool's modes: the description and the action or view parameter. */
function guidance(tool: Tool): string {
  const { action, view } = schemaOf(tool).properties;
  return `${tool.description}\n${(action ?? view)?.description ?? ''}`;
}

describe('political-comms MCP server tool list', () => {
  let client: Client;
  let tools: Tool[];
  const tool = (name: string) => tools.find((entry) => entry.name === name)!;

  beforeAll(async () => {
    client = new Client({ name: 'test-client', version: '0.0.0' });
    const { POLITICAL_COMMS_API_KEY: _key, ...env } = process.env;
    // No key: listing tools and refusing an unconfirmed write must both work without one.
    await client.connect(
      new StdioClientTransport({ command: process.execPath, args: [DIST_ENTRY], env: env as Record<string, string> }),
    );
    tools = (await client.listTools()).tools;
  }, 20_000);

  afterAll(async () => {
    await client.close();
  });

  it('lists one read and at most one write tool per resource, 56 tools or fewer', () => {
    expect(tools.map((entry) => entry.name).sort()).toEqual([...READ_TOOLS, ...WRITE_TOOLS, ...SIGNUP_TOOLS].sort());
    expect(tools.length).toBeLessThanOrEqual(56);
    const readOnly = tools.filter((entry) => entry.annotations?.readOnlyHint === true);
    expect(readOnly.map((entry) => entry.name).sort()).toEqual([...READ_TOOLS].sort());
  });

  it('keeps each description inside the 2 KB some clients cut at, and each schema an object without oneOf', () => {
    for (const entry of tools) {
      expect(entry.description!.length, entry.name).toBeGreaterThanOrEqual(30);
      expect(entry.description!.length, entry.name).toBeLessThanOrEqual(2048);
      expect(entry.inputSchema.type, entry.name).toBe('object');
      for (const key of ['oneOf', 'anyOf', 'allOf']) expect(entry.inputSchema, entry.name).not.toHaveProperty(key);
    }
  });

  it('requires action but not confirm on every write tool, so a preview call is valid, and exposes no delete action', () => {
    for (const name of WRITE_TOOLS) {
      const { required, properties } = schemaOf(tool(name));
      expect(required, name).toContain('action');
      expect(required, name).not.toContain('confirm');
      expect(properties.confirm!.type, name).toBe('boolean');
      expect(properties.action!.enum!.filter((action) => action.includes('delete')), name).toEqual([]);
    }
  });

  it('maps every old tool to a new tool and mode, with no old name left anywhere', () => {
    expect(MIGRATION).toHaveLength(54);
    const published = JSON.stringify(tools) + client.getInstructions();
    for (const [old, name, mode] of MIGRATION) {
      const [selector, value] = mode.split(': ');
      if (selector) expect(schemaOf(tool(name)).properties[selector]!.enum, old).toContain(value);
      expect(tools.map((entry) => entry.name), old).not.toContain(old);
      // The two media builders kept their name as an action.
      if (value !== old) expect(published, old).not.toMatch(new RegExp(`\\b${old}\\b`));
      const row = `| \`${old}\` | \`${name}\` | ${mode ? `\`${mode}\`` : 'none needed'} |`;
      expect(README, old).toContain(row);
      expect(CHANGELOG, old).toContain(row);
    }
  });

  it('names the fields of each action in the description, and of each field in the schema', () => {
    const projects = tool('write_projects');
    expect(projects.description).toContain('- add_recipient: ');
    expect(projects.description).toContain('(required: id, phone_number; optional: fields, occurrence_id)');
    expect(schemaOf(projects).properties.phone_number!.description).toMatch(/^\[add_recipient\] /);
    expect(schemaOf(tool('write_tags')).properties.name!.description).toMatch(/\[create\].*\[update\].*\[add_contacts\]/);
  });

  it('says that every action which sends a message charges for it', () => {
    const charging: Record<string, string[]> = {
      write_projects: ['test', 'schedule', 'start', 'add_recipient'],
      write_brands: ['submit', 'vet'],
      write_campaigns: ['submit'],
      write_campaign_verify_requests: ['submit'],
      write_email_templates: ['test'],
      write_email_campaigns: ['test', 'schedule', 'resume', 'add_recipient'],
      write_conversations: ['reply'],
      write_drafts: ['approve'],
      write_generations: ['broadcast', 'email_template'],
      write_phone_numbers: ['buy', 'update'],
      write_billing: ['add_funds', 'auto_recharge'],
      write_domains: ['add', 'buy', 'verify'],
      write_tags: ['add_contacts'],
      write_contact_lists: ['import', 'analyze'],
    };
    for (const [name, actions] of Object.entries(charging)) {
      const lines = tool(name).description!.split('\n');
      for (const action of actions) {
        expect(lines.find((line) => line.startsWith(`- ${action}: `)), `${name} ${action}`).toMatch(/charge/i);
      }
    }
  });

  it('starts no sign-up without confirm: true, with no API key set', async () => {
    const result = await client.callTool({
      name: 'signup_start',
      arguments: { email: 'dana@example.org', organization_name: 'Ex', first_name: 'Dana', last_name: 'Reyes' },
    });
    expect(result.isError).toBe(true);
    expect((result.content as Array<{ text: string }>)[0]!.text).toContain('Not run: signup_start needs confirm: true.');
  });

  it('refuses every write without confirm: true, and says when it charges', async () => {
    for (const [old, name, mode, args] of MIGRATION.filter((row) => row[1].startsWith('write_'))) {
      const action = mode.split(': ')[1];
      const result = await client.callTool({ name, arguments: { ...args, action } });
      const text = (result.content as Array<{ text: string }>)[0]!.text;
      expect(result.isError, old).toBe(true);
      expect(text, old).toContain(`Not run: ${name} action ${action} needs confirm: true.`);
      const line = tool(name).description!.split('\n').find((entry) => entry.startsWith(`- ${action}: `))!;
      if (/\bCharges |charged message/.test(line)) expect(text, old).toContain('do not guess an amount');
    }
  });

  it('sends no draft and no paid generation without confirm: true', async () => {
    for (const [name, action, args] of [
      ['write_drafts', 'approve', { id, updated_at: '2026-12-26T15:04:09.000Z' }],
      ['write_generations', 'broadcast', { goal: 'Vote early', protocol: 'sms' }],
    ] as const) {
      const result = await client.callTool({ name, arguments: { ...args, action } });
      expect(result.isError, name).toBe(true);
      expect((result.content as Array<{ text: string }>)[0]!.text).toContain('do not guess an amount');
    }
  });

  it('holds each call to the fields its own action or view takes', async () => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['write_projects', { confirm: true }, 'needs action to be one of: create, copy, test'],
      ['write_projects', { confirm: true, action: 'toString', id }, 'needs action to be one of'],
      ['write_projects', { confirm: true, action: 'schedule', id }, 'needs scheduled_at, scheduled_timezone'],
      ['write_drafts', { confirm: true, action: 'approve', id }, 'needs updated_at'],
      ['write_projects', { confirm: true, action: 'pause', id, phones: ['+12025550141'] }, 'does not take phones'],
      ['write_projects', { confirm: true, action: 'test', id, phones: [] }, 'phones must NOT have fewer than 1'],
      ['read_projects', { id, status: 'failed' }, 'view detail does not take status'],
      ['read_projects', { view: 'stats' }, 'needs id'],
      ['read_billing', {}, 'needs view to be one of: usage'],
      ['read_message_stats', {}, 'needs start_date, end_date'],
      ['list_projects', {}, 'Unknown tool'],
    ];
    for (const [name, args, message] of cases) {
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError, message).toBe(true);
      expect((result.content as Array<{ text: string }>)[0]!.text).toContain(message);
    }
  });

  it('compiles each schema once, however many calls are made', async () => {
    // The validator compiles through `new Function`, so counting those counts compilations.
    const preload =
      'data:text/javascript,' +
      encodeURIComponent(
        'globalThis.Function = new Proxy(Function, { construct(target, args) { process.stderr.write("compiled;"); return new target(...args); } });',
      );
    const compilations = async (calls: number) => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: ['--import', preload, DIST_ENTRY],
        stderr: 'pipe',
      });
      let stderr = '';
      transport.stderr!.on('data', (chunk) => (stderr += chunk));
      const ended = new Promise((resolve) => transport.stderr!.on('end', resolve));
      const counted = new Client({ name: 'test-client', version: '0.0.0' });
      await counted.connect(transport);
      for (let i = 0; i < calls; i += 1) {
        await counted.callTool({ name: 'write_projects', arguments: { action: 'pause', id } });
      }
      await counted.close();
      await ended;
      return stderr.split('compiled;').length - 1;
    };
    const once = await compilations(1);
    expect(once).toBeGreaterThan(0);
    expect(await compilations(5)).toBe(once);
  });

  it('advertises merge_values as an optional string map for a test send', () => {
    expect(schemaOf(tool('write_projects')).properties.merge_values).toEqual(
      expect.objectContaining({ type: 'object', additionalProperties: { type: 'string' } }),
    );
  });

  it('offers the channel filter on read_contact_lists', () => {
    expect(schemaOf(tool('read_contact_lists')).properties.channel?.enum).toEqual(['text', 'email', 'all']);
  });

  it('offers project types and survey questions with the API limits', () => {
    const projects = tool('write_projects');
    const { properties } = schemaOf(projects);
    expect(properties.type?.enum).toEqual(['broadcast', 'survey', 'triggered']);
    const questions = properties.questions!;
    expect([questions.minItems, questions.maxItems]).toEqual([2, 32]);
    expect(questions.items!.required).toEqual(['sequence', 'question_type', 'question_text']);
    expect(questions.items!.properties.question_type!.enum).toEqual(['intro', 'multiple_choice', 'open_ended', 'outro']);
    expect(questions.items!.properties.response_options!.maxItems).toBe(9);
    expect(guidance(projects)).toContain('type "survey"');
    expect(guidance(projects)).toContain('never follow_ups');
  });

  it('offers tag triggers and start times, and no reentry, on the trigger', () => {
    const trigger = schemaOf(tool('write_projects')).properties.trigger!;
    expect(trigger.properties.source?.enum).toEqual(['api', 'donation', 'event', 'tag']);
    expect(trigger.properties.start?.enum).toEqual(['immediate', 'next_day']);
    expect(trigger.properties.tag).toBeTruthy();
    expect(trigger.properties).not.toHaveProperty('reentry');
    expect(trigger.description).toContain('at most once');
  });

  it('describes follow-ups: the stop rules, once per person, and per-send charges', () => {
    const projects = tool('write_projects');
    const { properties } = schemaOf(projects);
    expect(properties.scheduled_timezone).toBeTruthy();
    expect(properties.sequence_send_time).toBeTruthy();
    expect(properties.follow_ups!.description).toContain('stop_on_reply');
    expect(properties.follow_ups!.description).toContain('stop_on_click');
    expect(guidance(projects)).toContain('at most once');
    expect(guidance(projects)).toContain('charged when it sends');
  });

  it('warns that tagging into a live trigger messages people', () => {
    for (const name of ['write_tags', 'write_contact_lists']) {
      const text = guidance(tool(name));
      expect(text, name).toContain('MESSAGES');
      expect(text, name).toContain('live_triggers');
      expect(text, name).toContain('get their explicit yes');
      expect(schemaOf(tool(name)).properties, name).toHaveProperty('fire_triggers');
    }
    expect(guidance(tool('read_tags'))).toContain('live_triggers');
    expect(guidance(tool('write_tags'))).toContain('runs in the background');
    expect(guidance(tool('write_tags'))).toContain('member_count in read_tags');
  });

  it('offers audience on a first start, and no too_soon or reentry anywhere', () => {
    for (const name of ['write_projects', 'write_email_campaigns']) {
      expect(schemaOf(tool(name)).properties.audience?.enum, name).toEqual(['current_and_new', 'new_only']);
    }
    expect(guidance(tool('write_projects'))).toContain('never block the start');
    expect(guidance(tool('read_projects'))).toContain('never block a send');
    expect(JSON.stringify(tools)).not.toContain('too_soon');
    expect(JSON.stringify(tools)).not.toContain('reentry');
  });

  it('describes ANY versus ALL and the list consent rule for tags on a project', () => {
    const { properties } = schemaOf(tool('write_projects'));
    expect(properties.tag_ids?.description).toContain('ANY');
    expect(properties.require_tag_ids?.description).toContain('ALL');
    expect(guidance(tool('write_projects'))).toContain('only sent to through a list row the sender can use');
  });
});

type Recorded = { method: string; path: string; body: unknown };

/** Runs the built server against a local API stub, so a tool call's HTTP request can be asserted. */
describe('political-comms MCP server requests', () => {
  let client: Client;
  let api: Server;
  const requests: Recorded[] = [];
  const reply: { data: unknown; status?: number } = { data: {} };

  async function readBody(req: IncomingMessage): Promise<unknown> {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    return raw ? JSON.parse(raw) : undefined;
  }

  async function call(name: string, args: Record<string, unknown>): Promise<{ request: Recorded; text: string }> {
    requests.length = 0;
    const result = await client.callTool({ name, arguments: args });
    const text = (result.content as Array<{ text: string }>)[0]?.text ?? '';
    expect(result.isError, text).toBeFalsy();
    expect(requests).toHaveLength(1);
    return { request: requests[0]!, text };
  }

  beforeAll(async () => {
    api = createServer(async (req, res) => {
      requests.push({ method: req.method!, path: req.url!, body: await readBody(req) });
      res.writeHead(reply.status ?? 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: reply.data }));
      reply.status = undefined;
    });
    await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
    const { port } = api.address() as AddressInfo;

    client = new Client({ name: 'test-client', version: '0.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [DIST_ENTRY],
        env: {
          ...process.env,
          POLITICAL_COMMS_API_KEY: 'pc_live_test',
          POLITICAL_COMMS_BASE_URL: `http://127.0.0.1:${port}/v1`,
        } as Record<string, string>,
      }),
    );
  }, 20_000);

  afterAll(async () => {
    await client.close();
    await new Promise((resolve) => api.close(resolve));
  });

  it('reaches every request the old tools made, through the new tool and mode', async () => {
    for (const [old, name, mode, args, expected] of MIGRATION) {
      reply.data = {};
      const [selector, value] = mode.split(': ');
      const { request } = await call(name, {
        ...args,
        ...(selector ? { [selector]: value } : {}),
        ...(selector === 'action' ? { confirm: true } : {}),
      });
      // The old tools sent no page; lists now carry the default one.
      const path = request.path.replace('/v1', '').replace(/[?&]limit=50(&cursor=start)?$/, '');
      expect(`${request.method} ${path}`, old).toBe(expected);
    }
  });

  it('reads one record when only id is given, and lists without it', async () => {
    expect((await call('read_projects', { id })).request.path).toBe('/v1/projects/x_1');
    expect((await call('read_projects', { brand_id: 'b_1' })).request.path).toBe('/v1/projects?brand_id=b_1&limit=50&cursor=start');
  });

  it('quotes the API estimate when an unconfirmed schedule is refused, and never sends it', async () => {
    const schedule = { action: 'schedule', id, scheduled_at: '2026-12-30T10:00:00-05:00', scheduled_timezone: 'America/New_York' };
    const refuse = async () => {
      requests.length = 0;
      const result = await client.callTool({ name: 'write_projects', arguments: schedule });
      expect(result.isError).toBe(true);
      expect(requests.map((request) => `${request.method} ${request.path}`)).toEqual(['GET /v1/projects/x_1']);
      return (result.content as Array<{ text: string }>)[0]!.text;
    };
    reply.data = { estimated_cost_cents: 35400, total_recipients: 11800 };
    expect(await refuse()).toContain('The API estimates $354.00 for the whole project (11,800 recipients)');
    reply.data = { estimated_cost_cents: 0, total_recipients: 0 };
    expect(await refuse()).toContain('No cost estimate is available');
  });

  it('read_tags GETs /tags with the organization and returns the tags', async () => {
    reply.data = [{ id: 'tag_1', name: 'Volunteers', kind: 'manual', member_count: 3 }];
    const { request, text } = await call('read_tags', { organization_id: 'org_2' });
    expect(request).toEqual({ method: 'GET', path: '/v1/tags?organization_id=org_2&limit=50&cursor=start', body: undefined });
    expect(JSON.parse(text).data[0].name).toBe('Volunteers');
  });

  it('write_media create_contact_card POSTs the card and returns the ready media file', async () => {
    reply.data = { media_id: 'media_9', status: 'ready', file_type: 'contact_card' };
    const phones = [{ number: '+15551234567', type: 'work' }];
    const { request, text } = await call('write_media', { confirm: true, action: 'create_contact_card', first_name: 'Dana', phones });
    expect(request).toEqual({
      method: 'POST',
      path: '/v1/media/contact-cards',
      body: { first_name: 'Dana', phones },
    });
    expect(JSON.parse(text).data.media_id).toBe('media_9');
  });

  it('write_media create_calendar_invite POSTs the event instants', async () => {
    reply.data = { media_id: 'media_10', status: 'ready', file_type: 'calendar' };
    const body = { title: 'Volunteer phone bank', starts_at: '2027-01-09T18:00:00-05:00', ends_at: '2027-01-09T20:30:00-05:00' };
    const { request } = await call('write_media', { confirm: true, action: 'create_calendar_invite', ...body });
    expect(request).toEqual({ method: 'POST', path: '/v1/media/calendar-invites', body });
  });

  it('write_tags create POSTs a manual tag by name', async () => {
    reply.data = { id: 'tag_1', name: 'Volunteers', kind: 'manual' };
    const { request } = await call('write_tags', { confirm: true, action: 'create', name: 'Volunteers' });
    expect(request).toEqual({ method: 'POST', path: '/v1/tags', body: { name: 'Volunteers' } });
  });

  it('write_tags create POSTs an activity tag with its window', async () => {
    reply.data = { id: 'tag_2', kind: 'activity' };
    const { request } = await call('write_tags', { confirm: true, action: 'create', activity_event: 'clicked', within_days: 30, organization_id: 'org_2' });
    expect(request.body).toEqual({ activity_event: 'clicked', within_days: 30, organization_id: 'org_2' });
  });

  it('write_tags create refuses both or neither of name and activity_event, and a window on a manual tag', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{}, 'exactly one of name or activity_event'],
      [{ name: 'Clickers', activity_event: 'clicked' }, 'exactly one of name or activity_event'],
      [{ name: 'Clickers', within_days: 30 }, 'remove within_days'],
    ];
    for (const [args, message] of cases) {
      requests.length = 0;
      const result = await client.callTool({ name: 'write_tags', arguments: { action: 'create', confirm: true, ...args } });
      expect(result.isError).toBe(true);
      expect((result.content as Array<{ text: string }>)[0]?.text).toContain(message);
      expect(requests).toHaveLength(0);
    }
  });

  it('write_tags update PATCHes the tag', async () => {
    reply.data = { id: 'tag_1', name: 'Core' };
    const { request } = await call('write_tags', { confirm: true, action: 'update', id: 'tag_1', name: 'Core' });
    expect(request).toEqual({ method: 'PATCH', path: '/v1/tags/tag_1', body: { name: 'Core' } });
  });

  it('write_tags add_contacts POSTs identifiers or a contact list and returns the counts', async () => {
    reply.data = { added: 1, invalid: 1 };
    const byIdentifiers = await call('write_tags', { action: 'add_contacts', confirm: true, id: 'tag_1', identifiers: ['+12025550141', 'x'] });
    expect(byIdentifiers.request).toEqual({
      method: 'POST',
      path: '/v1/tags/tag_1/contacts',
      body: { identifiers: ['+12025550141', 'x'] },
    });
    expect(JSON.parse(byIdentifiers.text).data).toEqual({ added: 1, invalid: 1 });

  });

  it('write_tags add_contacts with a contact list returns the 202 queued result as given', async () => {
    reply.data = { queued: true, job_id: 'job_1' };
    reply.status = 202;
    const byList = await call('write_tags', { action: 'add_contacts', confirm: true, id: 'tag_1', contact_list_id: 'cl_1' });
    expect(byList.request.body).toEqual({ contact_list_id: 'cl_1' });
    expect(JSON.parse(byList.text).data).toEqual({ queued: true, job_id: 'job_1' });
  });

  it('write_tags add_contacts by name with a contact list returns the tag, created, and the job', async () => {
    reply.data = { tag: { id: 'tag_9', name: 'Donor' }, created: false, queued: true, job_id: 'job_2' };
    reply.status = 202;
    const { text } = await call('write_tags', { action: 'add_contacts', confirm: true, name: 'Donor', contact_list_id: 'cl_1' });
    expect(JSON.parse(text).data).toEqual({ tag: { id: 'tag_9', name: 'Donor' }, created: false, queued: true, job_id: 'job_2' });
  });

  it('read_contact_lists detail passes a failed import reason through', async () => {
    const error = { code: 'TAG_COLUMN_TOO_MANY_TAGS', message: 'That column would create more than 100 tags.' };
    reply.data = { list_id: 'cl_1', import: { status: 'failed', error }, email: null };
    const { request, text } = await call('read_contact_lists', { view: 'detail', id: 'cl_1' });
    expect(request).toEqual({ method: 'GET', path: '/v1/contact-lists/cl_1', body: undefined });
    expect(JSON.parse(text).data.import.error).toEqual(error);
  });

  it('write_tags add_contacts with a name POSTs /tags/contacts and returns tag and created', async () => {
    reply.data = { tag: { id: 'tag_9', name: 'Donor' }, created: true, added: 1, invalid: 0 };
    const { request, text } = await call('write_tags', {
      action: 'add_contacts',
      confirm: true,
      name: 'Donor',
      organization_id: 'org_2',
      identifiers: ['ada@example.org'],
    });
    expect(request).toEqual({
      method: 'POST',
      path: '/v1/tags/contacts',
      body: { identifiers: ['ada@example.org'], name: 'Donor', organization_id: 'org_2' },
    });
    expect(JSON.parse(text).data.created).toBe(true);
  });

  it('write_tags add_contacts refuses both or neither of id and name without calling the API', async () => {
    for (const args of [
      { confirm: true, id: 'tag_1', name: 'Donor', identifiers: ['ada@example.org'] },
      { confirm: true, identifiers: ['ada@example.org'] },
    ]) {
      requests.length = 0;
      const result = await client.callTool({ name: 'write_tags', arguments: { action: 'add_contacts', ...args } });
      expect(result.isError).toBe(true);
      expect((result.content as Array<{ text: string }>)[0]?.text).toContain('exactly one of id or name');
      expect(requests).toHaveLength(0);
    }
  });

  it('write_tags add_contacts by name still requires confirm: true', async () => {
    requests.length = 0;
    const result = await client.callTool({
      name: 'write_tags',
      arguments: { action: 'add_contacts', name: 'Donor', identifiers: ['ada@example.org'] },
    });
    expect(result.isError).toBe(true);
    expect(requests).toHaveLength(0);
  });

  describe('list paging', () => {
    const page = { data: [{ id: 'row_1' }], has_more: true, next_cursor: 'next_1' };
    const query = async (name: string, args: Record<string, unknown>) => {
      const { request } = await call(name, args);
      return new URL(request.path, 'http://x').searchParams;
    };

    it.each(['read_tags', 'read_projects', 'read_contact_lists', 'read_organizations', 'read_opt_outs', 'read_drafts'])(
      '%s asks for 50 rows when the caller gives no limit',
      async (name) => {
        reply.data = page;
        expect((await query(name, {})).get('limit')).toBe('50');
      },
    );

    it('passes on the limit and cursor the caller gave', async () => {
      reply.data = page;
      const sent = await query('read_tags', { limit: 7, cursor: 'c_1' });
      expect([sent.get('limit'), sent.get('cursor')]).toEqual(['7', 'c_1']);
    });

    it('says how to get the next page when there is one, and nothing more on the last', async () => {
      reply.data = page;
      const more = await client.callTool({ name: 'read_tags', arguments: {} });
      const [answer, note] = more.content as Array<{ text: string }>;
      expect(JSON.parse(answer!.text).data.next_cursor).toBe('next_1');
      expect(note!.text).toContain('cursor "next_1"');
      reply.data = { data: [], has_more: false, next_cursor: null };
      expect((await client.callTool({ name: 'read_tags', arguments: {} })).content).toHaveLength(1);
    });

    it('sends no limit to a list the API does not page', async () => {
      reply.data = [];
      expect((await query('read_email_senders', {})).has('limit')).toBe(false);
      expect((await query('read_phone_numbers', { view: 'available' })).has('limit')).toBe(false);
    });
  });

  it('read_projects recipients is a read that sends its filters as query', async () => {
    reply.data = { data: [], has_more: false, next_cursor: null };
    const { request } = await call('read_projects', { view: 'recipients', id: 'proj_1', status: 'failed', limit: 5 });
    expect(request.method).toBe('GET');
    const url = new URL(request.path, 'http://x');
    expect(url.pathname).toBe('/v1/projects/proj_1/recipients');
    expect(url.searchParams.get('status')).toBe('failed');
    expect(url.searchParams.get('limit')).toBe('5');
  });

  it('read_projects send_check is a read that sends at and timezone as query', async () => {
    reply.data = { warnings: [], send_time_hint: null };
    const { request } = await call('read_projects', {
      view: 'send_check',
      id: 'proj_1',
      at: '2026-12-15T14:00:00-05:00',
      timezone: 'America/New_York',
    });
    expect(request.method).toBe('GET');
    const url = new URL(request.path, 'http://x');
    expect(url.pathname).toBe('/v1/projects/proj_1/send-check');
    expect(url.searchParams.get('timezone')).toBe('America/New_York');
  });

  it('write_projects create sends the tag fields and leaves out an omitted contact_list_ids', async () => {
    reply.data = { project_id: 'proj_1', status: 'draft' };
    const { request } = await call('write_projects', {
      action: 'create',
      confirm: true,
      organization_id: 'org_1',
      name: 'Tagged',
      protocol: 'sms',
      message_text: 'Hi',
      phone_number_ids: ['pn_1'],
      tag_ids: ['t1'],
      require_tag_ids: ['t2'],
      suppression_tag_ids: ['t3'],
    });
    expect(request.method).toBe('POST');
    expect(request.path).toBe('/v1/projects');
    expect(request.body).toMatchObject({ tag_ids: ['t1'], require_tag_ids: ['t2'], suppression_tag_ids: ['t3'] });
    expect(request.body).not.toHaveProperty('contact_list_ids');
  });

  it('write_projects create passes skip_days through and offers the day keys in the schema', async () => {
    reply.data = { project_id: 'proj_1', status: 'draft' };
    const { request } = await call('write_projects', {
      action: 'create',
      confirm: true,
      organization_id: 'org_1',
      name: 'Holiday-safe',
      protocol: 'sms',
      message_text: 'Hi',
      phone_number_ids: ['pn_1'],
      tag_ids: ['t1'],
      skip_days: ['christmas_day', 'black_friday'],
    });
    expect(request.body).toMatchObject({ skip_days: ['christmas_day', 'black_friday'] });
    const tools = await client.listTools();
    const schema = tools.tools.find((t) => t.name === 'write_projects')!.inputSchema as unknown as {
      properties: { skip_days: { items: { enum: string[] } } };
    };
    expect(schema.properties.skip_days.items.enum).toContain('black_friday');
    expect(schema.properties.skip_days.items.enum).not.toContain('election_day');
  });

  it('write_projects create passes link_tracking_links through and offers it in the schema', async () => {
    reply.data = { project_id: 'proj_1', status: 'draft' };
    const links = [
      { destination_url: 'https://example.org/vote', param_fields: ['phone'] },
      { destination_url: 'https://example.org/volunteer' },
    ];
    const { request } = await call('write_projects', {
      action: 'create',
      confirm: true,
      organization_id: 'org_1',
      name: 'Two links',
      protocol: 'sms',
      message_text: 'Vote {tracking_url} or volunteer {tracking_url_2}',
      phone_number_ids: ['pn_1'],
      link_tracking_enabled: true,
      link_tracking_domain_id: 'td_1',
      link_tracking_links: links,
    });
    expect(request.body).toMatchObject({ link_tracking_links: links });
    expect(request.body).not.toHaveProperty('link_tracking_destination_url');
    const tool = (await client.listTools()).tools.find((t) => t.name === 'write_projects')!;
    expect(Object.keys(tool.inputSchema.properties as object)).toContain('link_tracking_links');
  });

  it('write_tags add_contacts passes fire_triggers and returns triggers.entered', async () => {
    reply.data = { added: 1, invalid: 0, triggers: { entered: 1 } };
    const { request, text } = await call('write_tags', {
      action: 'add_contacts',
      confirm: true,
      id: 'tag_1',
      identifiers: ['+12025550141'],
      fire_triggers: false,
    });
    expect(request.body).toEqual({ identifiers: ['+12025550141'], fire_triggers: false });
    expect(JSON.parse(text).data.triggers).toEqual({ entered: 1 });
  });

  it('write_tags add_contacts by name with a list sends fire_triggers: true', async () => {
    reply.data = { tag: { id: 'tag_1' }, created: false, queued: true, job_id: 'job_1', fire_triggers: true };
    const { request } = await call('write_tags', { action: 'add_contacts', confirm: true, name: 'Volunteers', contact_list_id: 'cl_1', fire_triggers: true });
    expect(request).toEqual({
      method: 'POST',
      path: '/v1/tags/contacts',
      body: { contact_list_id: 'cl_1', fire_triggers: true, name: 'Volunteers' },
    });
  });

  it('write_projects start sends the audience; without one it sends no body', async () => {
    reply.data = { project_id: 'proj_1', status: 'active', type: 'triggered' };
    const withAudience = await call('write_projects', { action: 'start', confirm: true, id: 'proj_1', audience: 'current_and_new' });
    expect(withAudience.request).toEqual({ method: 'POST', path: '/v1/projects/proj_1/start', body: { audience: 'current_and_new' } });
    const bare = await call('write_projects', { action: 'start', confirm: true, id: 'proj_1' });
    expect(bare.request.body).toBeUndefined();
  });

  it('write_email_campaigns schedule sends the audience', async () => {
    reply.data = { id: 'camp_1', status: 'sending' };
    const { request } = await call('write_email_campaigns', { action: 'schedule', confirm: true, id: 'camp_1', audience: 'new_only' });
    expect(request).toEqual({ method: 'POST', path: '/v1/email/campaigns/camp_1/schedule', body: { audience: 'new_only' } });
  });

  it('write_projects create sends a tag trigger with follow-ups and the send time', async () => {
    reply.data = { project_id: 'proj_2' };
    const followUps = {
      steps: [{ message_text: 'Still in?', wait: { unit: 'days', amount: 2 } }],
      stop_on_reply: true,
      stop_on_click: false,
    };
    const { request } = await call('write_projects', {
      action: 'create',
      confirm: true,
      type: 'triggered',
      organization_id: 'org_1',
      name: 'Welcome',
      protocol: 'sms',
      message_text: 'Welcome!',
      phone_number_ids: ['pn_1'],
      trigger: { source: 'tag', tag: { tag_ids: ['tag_1'] }, start: 'next_day' },
      follow_ups: followUps,
      scheduled_timezone: 'America/Chicago',
      sequence_send_time: '09:00',
    });
    expect(request.body).toMatchObject({
      type: 'triggered',
      trigger: { source: 'tag', tag: { tag_ids: ['tag_1'] }, start: 'next_day' },
      follow_ups: followUps,
      scheduled_timezone: 'America/Chicago',
      sequence_send_time: '09:00',
    });
  });

  const surveyQuestions = [
    { sequence: 1, question_type: 'intro', question_text: 'Hi, 1 quick question?' },
    {
      sequence: 2,
      question_type: 'multiple_choice',
      question_text: 'Will you vote? Reply 1 Yes, 2 No.',
      response_options: [
        { value: 1, label: 'Yes' },
        { value: 2, label: 'No' },
      ],
    },
  ];

  it('write_projects create sends a survey with questions and no message fields', async () => {
    reply.data = { project_id: 'proj_3', type: 'survey', question_count: 2 };
    const { request } = await call('write_projects', {
      action: 'create',
      confirm: true,
      type: 'survey',
      organization_id: 'org_1',
      campaign_id: 'camp_1',
      name: 'Intent',
      phone_number_ids: ['pn_1'],
      contact_list_ids: ['cl_1'],
      tag_ids: ['tag_1'],
      questions: surveyQuestions,
      ai_survey_analysis_enabled: true,
    });
    expect(request).toEqual({
      method: 'POST',
      path: '/v1/projects',
      body: {
        type: 'survey',
        organization_id: 'org_1',
        campaign_id: 'camp_1',
        name: 'Intent',
        phone_number_ids: ['pn_1'],
        contact_list_ids: ['cl_1'],
        tag_ids: ['tag_1'],
        questions: surveyQuestions,
        ai_survey_analysis_enabled: true,
      },
    });
  });

  it('write_projects create refuses a mixed survey or message body without calling the API', async () => {
    const survey = { confirm: true, type: 'survey', organization_id: 'org_1', campaign_id: 'camp_1', name: 'S', phone_number_ids: ['pn_1'] };
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ ...survey, questions: surveyQuestions, message_text: 'Hi', protocol: 'sms' }, 'remove protocol, message_text'],
      [survey, 'needs questions and campaign_id'],
      [{ confirm: true, organization_id: 'org_1', name: 'B', phone_number_ids: ['pn_1'], protocol: 'sms', message_text: 'Hi', questions: surveyQuestions }, 'Only a survey takes questions'],
      [{ confirm: true, organization_id: 'org_1', name: 'B', phone_number_ids: ['pn_1'] }, 'needs protocol and message_text'],
    ];
    for (const [args, message] of cases) {
      requests.length = 0;
      const result = await client.callTool({ name: 'write_projects', arguments: { action: 'create', ...args } });
      expect(result.isError).toBe(true);
      expect((result.content as Array<{ text: string }>)[0]?.text).toContain(message);
      expect(requests).toHaveLength(0);
    }
  });

  it('write_contact_lists import sends fire_triggers only when given', async () => {
    reply.data = { purpose: 'audience', list_id: 'cl_1', fire_triggers: true };
    const withFire = await call('write_contact_lists', {
      action: 'import',
      confirm: true,
      source_url: 'https://example.org/a.csv',
      list_name: 'A',
      phone_column: 'Phone',
      tag_names: ['Walk list'],
      fire_triggers: true,
    });
    expect((withFire.request.body as Record<string, unknown>).fire_triggers).toBe(true);
    const without = await call('write_contact_lists', {
      action: 'import',
      confirm: true,
      source_url: 'https://example.org/a.csv',
      list_name: 'A',
      phone_column: 'Phone',
    });
    expect(without.request.body).not.toHaveProperty('fire_triggers');
  });

  it('write_contact_lists import sends tag_ids, tag_names, and tags_column', async () => {
    reply.data = { purpose: 'audience', list_id: 'cl_1' };
    const { request } = await call('write_contact_lists', {
      action: 'import',
      confirm: true,
      source_url: 'https://example.org/a.csv',
      list_name: 'A',
      phone_column: 'Phone',
      tag_ids: ['t1'],
      tag_names: ['Walk list'],
      tags_column: 'Tags',
    });
    expect(request.path).toBe('/v1/contact-lists/import');
    expect(request.body).toEqual({
      source_url: 'https://example.org/a.csv',
      list_name: 'A',
      phone_column: 'Phone',
      tag_ids: ['t1'],
      tag_names: ['Walk list'],
      tags_column: 'Tags',
    });
  });

});

describe('political-comms MCP server docs tools', () => {
  // The real llms-full.txt shape (apps/web/scripts/docs/lib/llms.js): a Source line,
  // then the page, pages joined by `---`, and code samples that start lines with `# `.
  const LLMS_FULL =
    'Source: https://docs.politicalcomms.com/help/sending-speed\n\n# Sending speed\n\n' +
    '> How fast you can send.\n\nPacing is normal on 10DLC.\n\n```bash\n# pacing check\ncurl /v1/projects\n```' +
    '\n\n---\n\n' +
    'Source: https://docs.politicalcomms.com/api-reference/authentication\n\n# Authentication\n\n' +
    'Send the X-API-Key header.\n';
  const requested: string[] = [];

  beforeEach(() => {
    requested.length = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      requested.push(url);
      if (url.endsWith('/llms-full.txt')) return new Response(LLMS_FULL);
      if (url.endsWith('/help/sending-speed.md')) return new Response('# Sending speed\n\nPacing is normal on 10DLC.\n');
      return new Response('', { status: 404 });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('splits llms-full.txt on Source lines, not on headings inside code samples', () => {
    const sections = parseLlmsFull(LLMS_FULL);
    expect(sections.map(({ title, slug }) => ({ title, slug }))).toEqual([
      { title: 'Sending speed', slug: 'help/sending-speed' },
      { title: 'Authentication', slug: 'api-reference/authentication' },
    ]);
    expect(sections[0]?.text).toContain('# pacing check');
    expect(sections[0]?.text).not.toContain('---');
  });

  it('search_docs ranks pages from the platform docs host', async () => {
    const { results } = await createDocsClient().search('pacing 10DLC');
    expect(results[0]).toMatchObject({ title: 'Sending speed', slug: 'help/sending-speed' });
    expect(results).toHaveLength(1);
    expect(requested).toEqual(['https://docs.politicalcomms.com/llms-full.txt']);
  });

  it('get_doc reads the page markdown from the platform docs host and refuses a path that is not a slug', async () => {
    const docs = createDocsClient();
    expect(await docs.get('/help/sending-speed.md')).toContain('Pacing is normal');
    expect(requested).toEqual(['https://docs.politicalcomms.com/help/sending-speed.md']);
    await expect(docs.get('../admin')).rejects.toThrow('Not a docs slug');
    await expect(docs.get('nope')).rejects.toThrow('HTTP 404');
  });
});
